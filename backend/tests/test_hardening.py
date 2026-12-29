import numpy as np
import pytest
from app import alerts, main
from app.alerts import check_webhook_url
from app.ratelimit import limiter
from .conftest import auth
from .test_checks import make
from .test_incidents import FakeLLM, feed, setup


def test_health_score_is_smooth_not_a_cliff():
    assert main.health_score({"critical": 0, "warning": 0, "info": 0}) == 100
    one = main.health_score({"critical": 1, "warning": 0, "info": 0})
    five = main.health_score({"critical": 5, "warning": 0, "info": 0})
    assert 100 > one > five > 0


@pytest.mark.parametrize("url", ["file:///etc/passwd", "ftp://example.com/x", "http://127.0.0.1:8000/x", "http://169.254.169.254/latest/meta-data",
                                 "http://10.0.0.5/hook", "http://localhost/hook", "not a url"])
def test_webhook_blocks_internal_and_odd_targets(url):
    with pytest.raises(ValueError):
        check_webhook_url(url)
    assert alerts.send_webhook(url, "x") is False


def test_webhook_allows_public_and_api_rejects_private(client, monkeypatch):
    monkeypatch.setattr(alerts, "_resolve", lambda host: {"93.184.216.34"})
    assert check_webhook_url("https://hooks.example.com/abc")
    h, did = setup(client)
    monkeypatch.setattr(alerts, "_resolve", lambda host: {"127.0.0.1"})
    r = client.patch(f"/datasets/{did}", json={"webhook_url": "http://evil.example.com/x"}, headers=h)
    assert r.status_code == 422 and "public" in r.json()["detail"]


def test_rate_limit_blocks_brute_force(client):
    limiter.enabled = True
    limiter.hits.clear()
    try:
        codes = [client.post("/auth/login", json={"email": "a@b.co", "password": "wrongpass1"}).status_code for _ in range(14)]
        assert codes[:12] == [401] * 12 and codes[12] == 429
        assert "Retry-After" in client.post("/auth/login", json={"email": "a@b.co", "password": "x" * 8}).headers
    finally:
        limiter.enabled = False
        limiter.hits.clear()


def test_password_rules_and_change(client):
    assert client.post("/auth/register", json={"email": "weak@x.com", "password": "12345678"}).status_code == 422
    assert client.post("/auth/register", json={"email": "weak@x.com", "password": "abcdefgh"}).status_code == 422
    h = auth(client, "pw@x.com", "oldpass123")
    assert client.post("/auth/password", json={"current_password": "nope", "new_password": "newpass123"}, headers=h).status_code == 400
    assert client.post("/auth/password", json={"current_password": "oldpass123", "new_password": "short"}, headers=h).status_code == 422
    assert client.post("/auth/password", json={"current_password": "oldpass123", "new_password": "newpass123"}, headers=h).json() == {"changed": True}
    assert client.post("/auth/login", json={"email": "pw@x.com", "password": "oldpass123"}).status_code == 401
    assert client.post("/auth/login", json={"email": "pw@x.com", "password": "newpass123"}).status_code == 200


def test_security_headers_and_body_limit(client, monkeypatch):
    r = client.get("/health")
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-frame-options"] == "DENY"
    monkeypatch.setattr("app.config.MAX_BODY_BYTES", 100)
    assert client.post("/auth/login", content=b"x" * 500, headers={"content-type": "application/json"}).status_code == 413


def test_overview_is_one_call_and_matches_summary(client):
    h, did = setup(client)
    feed(client, h, did)
    client.post("/datasets", json={"name": "second"}, headers=h)
    ov = client.get("/overview", headers=h).json()
    assert {o["dataset"]["name"] for o in ov} == {"orders", "second"}
    first = next(o for o in ov if o["dataset"]["id"] == did)
    s = client.get(f"/datasets/{did}/summary", headers=h).json()
    assert (first["health"], first["batches"], first["open_incidents"]) == (s["health"], s["batches"], s["open_incidents"])
    assert client.get("/overview").status_code == 401


def test_clean_batches_auto_resolve_open_incidents(client):
    h, did = setup(client)
    rng = feed(client, h, did)
    bad = [{**r, "amount": None} for r in make(rng)]
    assert client.post(f"/datasets/{did}/batches", json={"records": bad}, headers=h).status_code == 201
    assert client.get(f"/datasets/{did}/summary", headers=h).json()["open_incidents"]["critical"] >= 1
    for n in range(3):
        r = client.post(f"/datasets/{did}/batches", json={"records": make(rng)}, headers=h)
        assert r.status_code == 201 and r.json()["incidents"] == []
        still_open = client.get(f"/datasets/{did}/summary", headers=h).json()["open_incidents"]["critical"]
        assert (still_open > 0) == (n < 2)                     # closes after the 3rd consecutive clean batch
    inc = client.get("/incidents", headers=h).json()
    assert inc and all(i["status"] == "resolved" and i["auto_resolved"] is True for i in inc)
    assert client.get(f"/datasets/{did}/summary", headers=h).json()["health"] == 100


def test_analytics(client):
    h, did = setup(client)
    rng = feed(client, h, did)
    client.post(f"/datasets/{did}/batches", json={"records": [{**r, "amount": None} for r in make(rng)]}, headers=h)
    iid = client.get("/incidents", headers=h).json()[0]["id"]
    client.patch(f"/incidents/{iid}", json={"status": "resolved"}, headers=h)
    a = client.get("/analytics?days=7", headers=h).json()
    assert a["total"] >= 1 and a["by_check"]["nulls"] >= 1 and a["by_severity"]["critical"] >= 1
    assert len(a["daily"]) == 7 and sum(d["batches"] for d in a["daily"]) == 7
    assert a["top_columns"][0]["column"] == "amount" and a["mttr_minutes"] is not None
    assert client.get("/analytics?days=9999", headers=h).json()["days"] == 180


def test_ask_is_honest_when_disabled_and_verified_when_enabled(client, monkeypatch):
    h, did = setup(client)
    rng = feed(client, h, did)
    client.post(f"/datasets/{did}/batches", json={"records": [{**r, "amount": None} for r in make(rng)]}, headers=h)
    assert client.get("/ai/status", headers=h).json() == {"enabled": False}
    r = client.post(f"/datasets/{did}/ask", json={"question": "What is wrong?"}, headers=h)
    assert r.status_code == 503 and "ANTHROPIC_API_KEY" in r.json()["detail"]            # never a fake answer
    monkeypatch.setattr(main, "get_client", lambda: FakeLLM("The amount column is mostly null (health below 100)."))
    ok = client.post(f"/datasets/{did}/ask", json={"question": "What is wrong?"}, headers=h).json()
    assert ok["grounded"] is True and "amount" in ok["answer"]
    monkeypatch.setattr(main, "get_client", lambda: FakeLLM("Exactly 98765 rows were lost."))
    bad = client.post(f"/datasets/{did}/ask", json={"question": "How many lost?"}, headers=h).json()
    assert bad["grounded"] is False and "98765" in bad["ungrounded_numbers"]
    assert client.post(f"/datasets/{did}/ask", json={"question": "hi"}, headers=h).status_code == 422
    demo = {"Authorization": "Bearer " + client.post("/auth/demo").json()["access_token"]}
    assert client.post(f"/datasets/{did}/ask", json={"question": "What is wrong?"}, headers=demo).status_code == 403


def test_migration_adds_new_columns_and_indexes():
    import sqlite3, tempfile
    from sqlalchemy import create_engine, inspect
    from app.migrate import ensure_columns
    path = tempfile.mkdtemp() + "/old.db"
    c = sqlite3.connect(path)
    c.execute("CREATE TABLE datasets (id INTEGER PRIMARY KEY, name TEXT)")
    c.execute("CREATE TABLE incidents (id INTEGER PRIMARY KEY, dataset_id INTEGER, status TEXT)")
    c.execute("CREATE TABLE batches (id INTEGER PRIMARY KEY, dataset_id INTEGER)")
    c.commit(); c.close()
    eng = create_engine(f"sqlite:///{path}")
    assert set(ensure_columns(eng)) == {"datasets.baseline_batch_id", "datasets.clean_streak", "incidents.auto_resolved"}
    assert {i["name"] for i in inspect(eng).get_indexes("incidents")} >= {"ix_incidents_ds_status"}
    assert ensure_columns(eng) == []


def test_overview_trend_and_activity_feed(client):
    h, did = setup(client)
    rng = feed(client, h, did)
    client.post(f"/datasets/{did}/batches", json={"records": [{**r, "amount": None} for r in make(rng)]}, headers=h)
    ov = client.get("/overview", headers=h).json()[0]
    assert len(ov["trend"]) == 7 and ov["trend"][-1]["flagged"] is True and ov["trend"][0]["flagged"] is False
    ev = client.get("/activity?limit=5", headers=h).json()
    assert len(ev) == 5 and {e["type"] for e in ev} <= {"incident", "batch"}
    assert ev == sorted(ev, key=lambda e: e["at"], reverse=True)
    assert any(e["type"] == "incident" and e["dataset"] == "orders" and e["severity"] == "critical" for e in client.get("/activity?limit=50", headers=h).json())
    assert client.get("/activity").status_code == 401


def test_tiny_first_batches_do_not_poison_the_drift_reference(client):
    h, did = setup(client)
    rng = np.random.default_rng(5)
    for _ in range(4):                                     # four small batches: no reference yet, so no drift can be reported
        r = client.post(f"/datasets/{did}/batches", json={"records": make(rng, n=30)}, headers=h).json()
        assert all(i["check"] != "drift" for i in r["incidents"])
        assert "psi" not in r["batch"]["profile"]["columns"]["amount"]
    big = client.post(f"/datasets/{did}/batches", json={"records": make(rng)}, headers=h).json()      # first large batch becomes the reference
    assert big["batch"]["profile"]["columns"]["amount"]["psi"] < 0.01
    later = client.post(f"/datasets/{did}/batches", json={"records": make(rng)}, headers=h).json()
    assert all(i["check"] != "drift" for i in later["incidents"])
