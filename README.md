# 🛡️ DataSentinel — data & ML monitoring platform

Pipelines and models fail **silently**: a column goes null, a unit changes, a feed stops, a distribution shifts.
DataSentinel sits at ingestion, profiles every batch, catches these failures the moment they arrive, and explains
each incident using only the evidence it measured.

**Live demo:** _add your Vercel link_ · **API docs:** _add your Render link_/docs

## What it does
| Check | Catches | How |
|---|---|---|
| Schema | column removed/added, type changed | compared with the *majority* schema of recent batches (one bad batch never becomes the new normal) |
| Volume | partial loads, replayed data | robust z-score (median/MAD) + ratio to the usual row count |
| Nulls | broken joins, unfilled fields | null-rate jump versus a robust baseline |
| Drift | unit changes, population shifts | **PSI** against a fixed reference (decile bins for numbers, category mix for text); id-like columns excluded |
| Freshness | stalled pipelines | newest batch age vs. the dataset's own cadence (background sweep) |
| Anomaly | several metrics moving together | Isolation Forest over batch-level metrics (weak signal; shown only if nothing sharper fired) |

**Incidents** have a lifecycle (open → acknowledged → resolved), are de-duplicated per check+column, trigger Slack-compatible
webhook alerts for critical issues, and feed a **0–100 health score**.
**Explanations** come from an LLM (optional `ANTHROPIC_API_KEY`) that is told to use only numbers in the evidence JSON; the app then
**verifies** every number in its answer against the evidence and flags anything it can't trace. Without a key, a deterministic template is used.

## Benchmark (fault injection, synthetic data — reproduce it yourself)
60 streams × 30 batches of an orders table, 322 faults injected into random batches, 1,418 clean batches, real profiler + checks:

| Fault | Recall |
|---|---|
| null spike, column dropped, type change, volume drop, volume spike | 100% |
| unit change (×100), major drift (+1σ), category shift | 100% |
| **subtle drift (+0.3σ)** | **30%** (below the PSI threshold by design — see Limitations) |
| **Overall recall** | **93.5%** (301/322), every fault attributed to the correct check |
| **False alarms on clean batches** | **0 / 1,418** (batch-level precision 100%) |

Every fault is evaluated when its batch arrives (detection delay = 0 batches). `cd backend && python -m benchmark.run_benchmark 60`

**Limitations (honest):** synthetic data; thresholds were tuned on this generator (the first version had a 19% false-alarm rate on
id columns and recovery batches, fixed by excluding id-like columns and using a majority baseline); small shifts need more rows
or lower thresholds; drift is measured against the first batch, so a deliberate long-term change needs a reference reset (planned).

## Architecture
```
Python SDK / HTTP ──► FastAPI ──► profiler (stats only, no raw rows stored) ──► checks (pure functions) ──► incidents
                          │                                                                 │
                       PostgreSQL ◄───────────────────────────────────────────────┬────────┘
                          ▲                                                       └─► webhook alerts · LLM explainer (verified)
 Next.js dashboard ───────┘   JWT auth, roles: admin / engineer / viewer
```
Stack: FastAPI · SQLAlchemy · PostgreSQL · pandas/NumPy/scikit-learn · Next.js (TypeScript, Tailwind, Recharts) · Docker Compose · GitHub Actions.

## Run locally
```bash
docker compose up --build                 # API :8000/docs, dashboard :3000
python -m benchmark.seed_demo             # (from backend/, with a venv) fills a demo stream with 5 injected faults
```
Without Docker: `cd backend && pip install -r requirements-dev.txt && pytest -q && uvicorn app.main:app --reload`, then `cd frontend && npm i && npm run dev`.

## Use it from Python
```python
from datasentinel import Client          # sdk/datasentinel.py, stdlib only
c = Client("http://localhost:8000", "you@x.com", "password123")
c.send("orders", df)                      # DataFrame or list of dicts; creates the dataset if needed
```

## Deploy free (≈20 min)
1. **Database:** create a free project on Neon → copy the connection string as `postgresql+psycopg2://…?sslmode=require`.
2. **API:** Render → New → Blueprint → this repo (uses `render.yaml`). Set `DATABASE_URL`, `CORS_ORIGINS` (your Vercel URL).
3. **Frontend:** Vercel → import repo, **Root Directory = `frontend`**, env `NEXT_PUBLIC_API_URL` = your Render URL.
   For a one-click recruiter demo also set `NEXT_PUBLIC_DEMO_EMAIL=viewer@demo.dev` and `NEXT_PUBLIC_DEMO_PASSWORD=demo12345`.
4. **Seed:** `python -m benchmark.seed_demo https://<your-render-url> admin@demo.dev <password>` (first account = admin).
5. **Keep awake:** repo → Settings → Variables → `API_URL` = Render URL (the `keep-alive` workflow pings it every 10 min).

## Tests
`cd backend && pytest -q` → 18 tests: auth/roles, profiling, every check, incident lifecycle & de-duplication, webhook safety,
explainer grounding. CI also builds the frontend.

## Project structure
```
backend/app/        main.py (API) · checks.py (detection) · profiler.py · explain.py · alerts.py · security.py · models.py
backend/benchmark/  generator.py (labelled faults) · run_benchmark.py · seed_demo.py
backend/tests/      API, checks, incidents, explainer
frontend/           Next.js dashboard: login, datasets overview, dataset detail with charts, incidents
sdk/                datasentinel.py client
```
