import asyncio, csv, io, json, os, secrets
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import BackgroundTasks, Depends, FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from . import config
from .alerts import send_webhook
from .checks import SEV_RANK, Finding, check_freshness, evaluate
from .db import Base, SessionLocal, engine, get_db
from .explain import explain
from .migrate import ensure_columns
from .models import ApiKey, Batch, Dataset, Incident, User, now
from .profiler import build_reference, profile_records
from .schemas import (BatchIn, BatchOut, Credentials, DatasetIn, DatasetOut, DatasetPatch, DatasetSettings, IncidentOut, IncidentUpdate,
                      IngestOut, KeyIn, KeyOut, Token, UserOut)
from .security import current_user, hash_key, hash_password, make_token, require_role, verify_password

PENALTY = {"critical": 30, "warning": 10, "info": 3}
DEMO_EMAIL = "demo@datasentinel.app"


def deny_demo(user: User):
    if user.email == DEMO_EMAIL:
        raise HTTPException(403, "The public demo account cannot do this. Register your own account to try it.")


def record_findings(db: Session, ds: Dataset, batch: Batch | None, findings: list[Finding]) -> list[Incident]:
    """Create incidents, de-duplicating against an unresolved incident for the same check+column."""
    out = []
    for f in findings:
        existing = db.scalar(select(Incident).where(
            Incident.dataset_id == ds.id, Incident.check == f.check, Incident.column == f.column, Incident.status != "resolved"))
        if existing:
            existing.occurrences += 1
            existing.batch_id = batch.id if batch else existing.batch_id
            existing.evidence, existing.message = f.evidence, f.message
            if SEV_RANK[f.severity] > SEV_RANK[existing.severity]:
                existing.severity = f.severity
            out.append(existing)
        else:
            inc = Incident(dataset_id=ds.id, batch_id=batch.id if batch else None, check=f.check, severity=f.severity,
                           column=f.column, message=f.message, evidence=f.evidence)
            db.add(inc)
            out.append(inc)
    db.commit()
    return out


def _freshness_sweep():
    with SessionLocal() as db:
        for ds in db.scalars(select(Dataset)).all():
            times = [b for (b,) in db.execute(select(Batch.created_at).where(Batch.dataset_id == ds.id))]
            record_findings(db, ds, None, check_freshness(times))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    ensure_columns(engine)
    task = None
    interval = int(os.getenv("FRESHNESS_INTERVAL_SECONDS", "0"))
    if interval > 0:
        async def loop():
            while True:
                await asyncio.sleep(interval)
                await asyncio.to_thread(_freshness_sweep)
        task = asyncio.create_task(loop())
    yield
    if task:
        task.cancel()


app = FastAPI(title="DataSentinel API", version="1.0.0", lifespan=lifespan,
              description="Data & ML monitoring: ingest batches, profile them, detect schema/null/volume/drift/freshness problems, explain incidents.")
app.add_middleware(CORSMiddleware, allow_origins=[o for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o],
                   allow_origin_regex=r"https://datasentinel[a-z0-9-]*\.vercel\.app", allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------- auth ----------
@app.post("/auth/register", response_model=UserOut, status_code=201)
def register(body: Credentials, db: Session = Depends(get_db)):
    first = db.scalar(select(User.id).where(User.email != DEMO_EMAIL).limit(1)) is None
    user = User(email=body.email, password_hash=hash_password(body.password), role="admin" if first else "viewer")
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already registered")
    return user


@app.post("/auth/login", response_model=Token)
def login(body: Credentials, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Wrong email or password")
    return Token(access_token=make_token(user))


@app.get("/auth/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user


@app.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    return db.scalars(select(User).order_by(User.id)).all()


@app.patch("/users/{user_id}/role", response_model=UserOut)
def set_role(user_id: int, role: str, db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    if role not in ("admin", "engineer", "viewer"):
        raise HTTPException(422, "role must be admin, engineer or viewer")
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404, "User not found")
    target.role = role
    db.commit()
    return target


# ---------- datasets ----------
def _get_ds(db: Session, dataset_id: int) -> Dataset:
    ds = db.get(Dataset, dataset_id)
    if not ds:
        raise HTTPException(404, "Dataset not found")
    return ds


@app.post("/datasets", response_model=DatasetOut, status_code=201)
def create_dataset(body: DatasetIn, db: Session = Depends(get_db), user: User = Depends(require_role("admin", "engineer"))):
    deny_demo(user)
    ds = Dataset(name=body.name.strip(), owner_id=user.id, webhook_url=body.webhook_url)
    db.add(ds)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Dataset name already exists")
    return ds


@app.get("/datasets", response_model=list[DatasetOut])
def list_datasets(db: Session = Depends(get_db), _: User = Depends(current_user)):
    return db.scalars(select(Dataset).order_by(Dataset.id)).all()


# ---------- ingestion + detection ----------
def ingest_records(db: Session, ds: Dataset, records: list[dict]) -> tuple[Batch, list[Incident]]:
    first = ds.reference is None
    if first:
        ds.reference = build_reference(records)
    prof = profile_records(records, ds.reference)
    q = select(Batch).where(Batch.dataset_id == ds.id)
    if ds.baseline_batch_id:
        q = q.where(Batch.id > ds.baseline_batch_id)
    history = [b.profile for b in db.scalars(q.order_by(Batch.id.desc()).limit(40)).all()][::-1]
    findings = evaluate(prof, history)
    batch = Batch(dataset_id=ds.id, row_count=prof["row_count"], profile=prof)
    db.add(batch)
    db.flush()
    return batch, record_findings(db, ds, batch, findings)


@app.post("/datasets/{dataset_id}/batches", response_model=IngestOut, status_code=201)
def ingest_batch(dataset_id: int, body: BatchIn, tasks: BackgroundTasks, db: Session = Depends(get_db),
                 user: User = Depends(require_role("admin", "engineer"))):
    deny_demo(user)
    ds = _get_ds(db, dataset_id)
    if len(body.records) > config.MAX_ROWS_PER_BATCH:
        raise HTTPException(413, f"Max {config.MAX_ROWS_PER_BATCH} rows per batch")
    batch, incidents = ingest_records(db, ds, body.records)
    for inc in incidents:
        if inc.severity == "critical" and inc.occurrences == 1:
            tasks.add_task(send_webhook, ds.webhook_url, f"🚨 [{ds.name}] {inc.message}")
    return IngestOut(batch=batch, incidents=incidents)


class SimIn(BaseModel):
    fault: str | None = None


@app.post("/datasets/{dataset_id}/simulate", response_model=IngestOut, status_code=201)
def simulate(dataset_id: int, body: SimIn, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "engineer"))):
    """Interactive demo: send one new batch (healthy or with an injected fault) and watch detection react."""
    import numpy as np
    from .demo import FAULTS, make_batch
    ds = _get_ds(db, dataset_id)
    if ds.name != "orders-demo":
        raise HTTPException(400, "Simulation is only available on the orders-demo dataset")
    if body.fault and body.fault not in FAULTS:
        raise HTTPException(422, f"fault must be one of: {', '.join(FAULTS)}")
    batch, incidents = ingest_records(db, ds, make_batch(np.random.default_rng(), body.fault))
    return IngestOut(batch=batch, incidents=incidents)


def _seed_orders_demo(db: Session, owner_id: int) -> Dataset:
    """A 30-batch 'orders' stream with 5 known faults injected."""
    import numpy as np
    from .demo import make_batch
    ds = Dataset(name="orders-demo", owner_id=owner_id)
    db.add(ds)
    db.flush()
    rng = np.random.default_rng(42)
    plan = {12: "null_spike", 16: "unit_change", 20: "volume_drop", 24: "category_shift", 27: "column_dropped"}
    for i in range(30):
        ingest_records(db, ds, make_batch(rng, plan.get(i)))
    db.commit()
    return ds


@app.post("/admin/seed-demo")
def seed_demo(db: Session = Depends(get_db), user: User = Depends(require_role("admin"))):
    if db.scalar(select(Dataset).where(Dataset.name == "orders-demo")):
        raise HTTPException(409, "Demo data already loaded")
    ds = _seed_orders_demo(db, user.id)
    return {"dataset_id": ds.id, "batches": 30}


@app.post("/auth/demo", response_model=Token)
def demo_login(db: Session = Depends(get_db)):
    """One-click public demo: a shared engineer account that can explore and inject faults but cannot create datasets or ingest real data."""
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    try:
        if not user:
            user = User(email=DEMO_EMAIL, password_hash=hash_password(secrets.token_urlsafe(24)), role="engineer")
            db.add(user)
            db.commit()
        if not db.scalar(select(Dataset).where(Dataset.name == "orders-demo")):
            _seed_orders_demo(db, user.id)
    except IntegrityError:        # two first visitors at once: the other request won, carry on
        db.rollback()
        user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    return Token(access_token=make_token(user))


@app.get("/datasets/{dataset_id}/batches", response_model=list[BatchOut])
def list_batches(dataset_id: int, limit: int = 50, db: Session = Depends(get_db), _: User = Depends(current_user)):
    _get_ds(db, dataset_id)
    q = select(Batch).where(Batch.dataset_id == dataset_id).order_by(Batch.id.desc()).limit(min(limit, 200))
    return db.scalars(q).all()


@app.post("/datasets/{dataset_id}/check-freshness", response_model=list[IncidentOut])
def run_freshness(dataset_id: int, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "engineer"))):
    ds = _get_ds(db, dataset_id)
    times = [t for (t,) in db.execute(select(Batch.created_at).where(Batch.dataset_id == ds.id))]
    return record_findings(db, ds, None, check_freshness(times))


@app.get("/datasets/{dataset_id}/summary")
def summary(dataset_id: int, db: Session = Depends(get_db), _: User = Depends(current_user)):
    ds = _get_ds(db, dataset_id)
    batches = db.scalars(select(Batch).where(Batch.dataset_id == ds.id).order_by(Batch.id.desc()).limit(60)).all()[::-1]
    open_inc = db.scalars(select(Incident).where(Incident.dataset_id == ds.id, Incident.status != "resolved")).all()
    counts = {s: sum(1 for i in open_inc if i.severity == s) for s in PENALTY}
    health = max(0, 100 - sum(PENALTY[i.severity] for i in open_inc))
    series = [{"batch_id": b.id, "created_at": b.created_at.isoformat(), "row_count": b.row_count,
               "null_rates": {c: v["null_rate"] for c, v in b.profile["columns"].items()},
               "psi": {c: v["psi"] for c, v in b.profile["columns"].items() if "psi" in v}} for b in batches]
    return {"dataset": {"id": ds.id, "name": ds.name}, "health": health, "open_incidents": counts,
            "batches": len(batches), "last_batch_at": batches[-1].created_at.isoformat() if batches else None, "series": series}


@app.post("/datasets/{dataset_id}/upload", response_model=IngestOut, status_code=201)
async def upload_csv(dataset_id: int, file: UploadFile = File(...), db: Session = Depends(get_db),
                     user: User = Depends(require_role("admin", "engineer"))):
    """Upload a CSV file as one batch (drag-and-drop in the dashboard)."""
    import pandas as pd
    deny_demo(user)
    ds = _get_ds(db, dataset_id)
    raw = await file.read()
    if len(raw) > 8_000_000:
        raise HTTPException(413, "CSV is larger than 8 MB")
    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception:
        raise HTTPException(422, "Could not read this file as CSV")
    if df.empty or len(df.columns) == 0:
        raise HTTPException(422, "The CSV has no rows")
    if len(df) > config.MAX_ROWS_PER_BATCH:
        raise HTTPException(413, f"Max {config.MAX_ROWS_PER_BATCH} rows per batch")
    batch, incidents = ingest_records(db, ds, json.loads(df.to_json(orient="records")))
    return IngestOut(batch=batch, incidents=incidents)


@app.post("/datasets/{dataset_id}/reset-baseline")
def reset_baseline(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("admin", "engineer"))):
    """'Accept the current data as the new normal': the next batch becomes the new reference and open incidents are resolved."""
    deny_demo(user)
    ds = _get_ds(db, dataset_id)
    ds.baseline_batch_id = db.scalar(select(Batch.id).where(Batch.dataset_id == ds.id).order_by(Batch.id.desc()).limit(1))
    ds.reference = None
    closed = db.scalars(select(Incident).where(Incident.dataset_id == ds.id, Incident.status != "resolved")).all()
    for i in closed:
        i.status, i.handled_by = "resolved", user.id
    db.commit()
    return {"resolved_incidents": len(closed)}


@app.patch("/datasets/{dataset_id}", response_model=DatasetSettings)
def update_dataset(dataset_id: int, body: DatasetPatch, db: Session = Depends(get_db), user: User = Depends(require_role("admin", "engineer"))):
    deny_demo(user)
    ds = _get_ds(db, dataset_id)
    ds.webhook_url = (body.webhook_url or "").strip() or None
    db.commit()
    return ds


@app.delete("/datasets/{dataset_id}", status_code=204)
def delete_dataset(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("admin"))):
    ds = _get_ds(db, dataset_id)
    for inc in db.scalars(select(Incident).where(Incident.dataset_id == ds.id)).all():
        db.delete(inc)
    db.delete(ds)
    db.commit()
    return Response(status_code=204)


@app.post("/datasets/{dataset_id}/test-alert")
def test_alert(dataset_id: int, db: Session = Depends(get_db), user: User = Depends(require_role("admin", "engineer"))):
    ds = _get_ds(db, dataset_id)
    return {"sent": send_webhook(ds.webhook_url, f"✅ DataSentinel test alert for dataset '{ds.name}'")}


# ---------- API keys ----------
@app.post("/api-keys")
def create_key(body: KeyIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    deny_demo(user)
    raw = "ds_" + secrets.token_urlsafe(32)
    key = ApiKey(user_id=user.id, name=body.name.strip(), prefix=raw[:10], key_hash=hash_key(raw))
    db.add(key)
    db.commit()
    return {"id": key.id, "name": key.name, "key": raw, "note": "Copy this key now. It is shown only once."}


@app.get("/api-keys", response_model=list[KeyOut])
def list_keys(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return db.scalars(select(ApiKey).where(ApiKey.user_id == user.id).order_by(ApiKey.id.desc())).all()


@app.delete("/api-keys/{key_id}", status_code=204)
def delete_key(key_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    key = db.get(ApiKey, key_id)
    if not key or key.user_id != user.id:
        raise HTTPException(404, "Key not found")
    db.delete(key)
    db.commit()
    return Response(status_code=204)


# ---------- incidents ----------
@app.get("/incidents", response_model=list[IncidentOut])
def list_incidents(status: str | None = None, dataset_id: int | None = None, limit: int = 100,
                   db: Session = Depends(get_db), _: User = Depends(current_user)):
    q = select(Incident).order_by(Incident.updated_at.desc()).limit(min(limit, 500))
    if status:
        q = q.where(Incident.status == status)
    if dataset_id:
        q = q.where(Incident.dataset_id == dataset_id)
    return db.scalars(q).all()


@app.get("/export/incidents.csv")
def export_incidents(status: str | None = None, dataset_id: int | None = None, db: Session = Depends(get_db), _: User = Depends(current_user)):
    q = select(Incident).order_by(Incident.id)
    if status:
        q = q.where(Incident.status == status)
    if dataset_id:
        q = q.where(Incident.dataset_id == dataset_id)
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["id", "dataset_id", "batch_id", "check", "severity", "column", "status", "occurrences", "message", "created_at", "updated_at"])
    for i in db.scalars(q).all():
        w.writerow([i.id, i.dataset_id, i.batch_id, i.check, i.severity, i.column or "", i.status, i.occurrences, i.message, i.created_at.isoformat(), i.updated_at.isoformat()])
    return Response(out.getvalue(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=incidents.csv"})


@app.patch("/incidents/{incident_id}", response_model=IncidentOut)
def update_incident(incident_id: int, body: IncidentUpdate, db: Session = Depends(get_db),
                    user: User = Depends(require_role("admin", "engineer"))):
    inc = db.get(Incident, incident_id)
    if not inc:
        raise HTTPException(404, "Incident not found")
    if body.status not in ("open", "acknowledged", "resolved"):
        raise HTTPException(422, "status must be open, acknowledged or resolved")
    inc.status, inc.handled_by = body.status, user.id
    db.commit()
    return inc


@app.post("/incidents/{incident_id}/explain", response_model=IncidentOut)
def explain_incident(incident_id: int, db: Session = Depends(get_db), _: User = Depends(require_role("admin", "engineer"))):
    inc = db.get(Incident, incident_id)
    if not inc:
        raise HTTPException(404, "Incident not found")
    inc.explanation = explain(inc.check, inc.message, inc.evidence)
    db.commit()
    return inc
