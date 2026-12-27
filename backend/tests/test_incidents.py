import numpy as np
from app import alerts, main
from app.explain import explain, ungrounded_numbers
from .conftest import auth
from .test_checks import make


def setup(client):
    admin = auth(client, "boss@x.com")
    ds = client.post("/datasets", json={"name": "orders"}, headers=admin).json()
    return admin, ds["id"]


def feed(client, h, did, n_clean=6, seed=1):
    rng = np.random.default_rng(seed)
    for _ in range(n_clean):
        assert client.post(f"/datasets/{did}/batches", json={"records": make(rng)}, headers=h).status_code == 201
    return rng


def test_clean_stream_no_incidents(client):
    h, did = setup(client)
    feed(client, h, did)
    assert client.get("/incidents", headers=h).json() == []
    s = client.get(f"/datasets/{did}/summary", headers=h).json()
    assert s["health"] == 100 and s["batches"] == 6


def test_fault_creates_incident_and_lifecycle(client, monkeypatch):
    sent = []
    monkeypatch.setattr(main, "send_webhook", lambda url, text: sent.append(text))
    h, did = setup(client)
    rng = feed(client, h, did)
    bad = [{**r, "amount": None} for r in make(rng)]
    r = client.post(f"/datasets/{did}/batches", json={"records": bad}, headers=h).json()
    inc = next(i for i in r["incidents"] if i["check"] == "nulls")
    assert inc["severity"] == "critical" and inc["status"] == "open"
    assert sent and "amount" in sent[0]
    assert client.get(f"/datasets/{did}/summary", headers=h).json()["health"] <= 70
    # same problem again de-duplicates and counts occurrences
    r2 = client.post(f"/datasets/{did}/batches", json={"records": bad}, headers=h).json()
    again = next(i for i in r2["incidents"] if i["check"] == "nulls")
    assert again["id"] == inc["id"] and again["occurrences"] == 2
    # explain then acknowledge then resolve
    ex = client.post(f"/incidents/{inc['id']}/explain", headers=h).json()["explanation"]
    assert ex["source"] == "template" and ex["grounded"] is True
    assert client.patch(f"/incidents/{inc['id']}", json={"status": "acknowledged"}, headers=h).json()["status"] == "acknowledged"
    assert client.patch(f"/incidents/{inc['id']}", json={"status": "resolved"}, headers=h).json()["status"] == "resolved"
    assert client.patch(f"/incidents/{inc['id']}", json={"status": "nope"}, headers=h).status_code == 422


def test_viewer_cannot_modify_incidents(client):
    h, did = setup(client)
    rng = feed(client, h, did)
    r = client.post(f"/datasets/{did}/batches", json={"records": make(rng)[:50]}, headers=h).json()
    iid = r["incidents"][0]["id"]
    v = auth(client, "viewer@x.com")
    assert client.get("/incidents", headers=v).status_code == 200
    assert client.patch(f"/incidents/{iid}", json={"status": "resolved"}, headers=v).status_code == 403
    assert client.post(f"/incidents/{iid}/explain", headers=v).status_code == 403


class FakeLLM:
    def __init__(self, text):
        self.messages = self
        self._t = text

    def create(self, **kw):
        class B:
            type = "text"
        b = B(); b.text = self._t
        class R:
            content = [b]
        return R()


def test_explainer_flags_invented_numbers():
    ev = {"null_rate": 0.5, "baseline_null_rate": 0.05}
    good = explain("nulls", "Null rate jumped", ev, client=FakeLLM("Null rate hit 50% versus a usual 5%."))
    assert good["source"] == "llm" and good["grounded"]
    bad = explain("nulls", "Null rate jumped", ev, client=FakeLLM("Null rate hit 50%, affecting 12345 customers."))
    assert not bad["grounded"] and "12345" in bad["ungrounded_numbers"]
    assert ungrounded_numbers("rows fell to 100 from 500", {"row_count": 100, "baseline_median": 500}) == []


def test_webhook_never_raises():
    assert alerts.send_webhook("http://127.0.0.1:9/nothing", "x") is False
    assert alerts.send_webhook(None, "x") is False


def test_seed_demo_button(client):
    h, _ = setup(client)
    r = client.post("/admin/seed-demo", headers=h)
    assert r.status_code == 200 and r.json()["batches"] == 30
    inc = client.get("/incidents", headers=h).json()
    assert len([i for i in inc if i["severity"] == "critical"]) == 5
    assert client.post("/admin/seed-demo", headers=h).status_code == 409
    v = auth(client, "viewer2@x.com")
    assert client.post("/admin/seed-demo", headers=v).status_code == 403


def test_simulate_fault_and_healthy(client):
    h, _ = setup(client)
    did = client.post("/admin/seed-demo", headers=h).json()["dataset_id"]
    client.patch  # noqa
    bad = client.post(f"/datasets/{did}/simulate", json={"fault": "null_spike"}, headers=h)
    assert bad.status_code == 201 and any(i["check"] == "nulls" for i in bad.json()["incidents"])
    assert client.post(f"/datasets/{did}/simulate", json={"fault": "nope"}, headers=h).status_code == 422
    other = client.post("/datasets", json={"name": "other"}, headers=h).json()["id"]
    assert client.post(f"/datasets/{other}/simulate", json={}, headers=h).status_code == 400


def test_public_demo_login(client):
    t = client.post("/auth/demo").json()["access_token"]
    h = {"Authorization": f"Bearer {t}"}
    assert client.get("/auth/me", headers=h).json()["role"] == "engineer"
    ds = client.get("/datasets", headers=h).json()
    assert [d["name"] for d in ds] == ["orders-demo"]
    assert len([i for i in client.get("/incidents", headers=h).json() if i["severity"] == "critical"]) == 5
    # can play with the simulator, cannot create datasets or push real data
    assert client.post(f"/datasets/{ds[0]['id']}/simulate", json={"fault": "null_spike"}, headers=h).status_code == 201
    assert client.post("/datasets", json={"name": "mine"}, headers=h).status_code == 403
    assert client.post(f"/datasets/{ds[0]['id']}/batches", json={"records": [{"a": 1}]}, headers=h).status_code == 403
    # the first real user to register is still the admin even though the demo account exists
    a = auth(client, "owner@x.com")
    assert client.get("/auth/me", headers=a).json()["role"] == "admin"
    assert client.post("/auth/demo").status_code == 200      # idempotent


def test_csv_upload_reset_keys_export_delete(client, monkeypatch):
    monkeypatch.setattr('app.alerts._resolve', lambda host: {'93.184.216.34'})   # pretend example.com is a public address
    import io
    h, did = setup(client)
    rng = np.random.default_rng(3)
    import pandas as pd
    for _ in range(6):
        df = pd.DataFrame(make(rng) if (make := __import__("tests.test_checks", fromlist=["make"]).make) else [])
        r = client.post(f"/datasets/{did}/upload", files={"file": ("b.csv", df.to_csv(index=False), "text/csv")}, headers=h)
        assert r.status_code == 201
    assert client.post(f"/datasets/{did}/upload", files={"file": ("x.csv", "", "text/csv")}, headers=h).status_code == 422
    assert client.post(f"/datasets/{did}/upload", files={"file": ("x.csv", "a,b\n", "text/csv")}, headers=h).status_code == 422
    # a bad csv creates an incident; reset-baseline resolves it and starts a new normal
    bad = pd.DataFrame(make(rng)).assign(amount=None)
    r = client.post(f"/datasets/{did}/upload", files={"file": ("bad.csv", bad.to_csv(index=False), "text/csv")}, headers=h).json()
    assert any(i["check"] == "nulls" for i in r["incidents"])
    assert client.post(f"/datasets/{did}/reset-baseline", headers=h).json()["resolved_incidents"] >= 1
    r = client.post(f"/datasets/{did}/upload", files={"file": ("n.csv", bad.to_csv(index=False), "text/csv")}, headers=h).json()
    assert r["incidents"] == []                     # the null-heavy data is the new normal (becomes reference)
    # api keys: create, use instead of a login token, revoke
    k = client.post("/api-keys", json={"name": "ci"}, headers=h).json()
    kh = {"Authorization": f"Bearer {k['key']}"}
    assert client.get("/auth/me", headers=kh).status_code == 200
    assert client.get("/api-keys", headers=h).json()[0]["last_used_at"] is not None
    assert "key" not in client.get("/api-keys", headers=h).json()[0]
    assert client.delete(f"/api-keys/{k['id']}", headers=h).status_code == 204
    assert client.get("/auth/me", headers=kh).status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer ds_nonsense"}).status_code == 401
    # export + settings + delete
    csv_text = client.get("/export/incidents.csv", headers=h).text
    assert csv_text.startswith("id,dataset_id") and "nulls" in csv_text
    assert client.patch(f"/datasets/{did}", json={"webhook_url": "https://example.com/hook"}, headers=h).json()["webhook_url"] == "https://example.com/hook"
    assert client.post(f"/datasets/{did}/test-alert", headers=h).json() == {"sent": False}   # unreachable URL, never raises
    v = auth(client, "v9@x.com")
    assert client.delete(f"/datasets/{did}", headers=v).status_code == 403
    assert client.delete(f"/datasets/{did}", headers=h).status_code == 204
    assert client.get(f"/datasets/{did}/summary", headers=h).status_code == 404
