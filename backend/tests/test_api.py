import uuid
from .conftest import auth


def uid():
    return uuid.uuid4().hex[:8]


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_register_login_me_and_duplicate(client):
    e = f"{uid()}@x.com"
    h = auth(client, e)
    assert client.get("/auth/me", headers=h).json()["email"] == e
    assert client.post("/auth/register", json={"email": e, "password": "password123"}).status_code == 409
    assert client.post("/auth/login", json={"email": e, "password": "wrongpass1"}).status_code == 401


def test_requires_auth(client):
    assert client.get("/datasets").status_code == 401
    assert client.get("/datasets", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_role_enforcement(client):
    admin = auth(client, f"a{uid()}@x.com")          # first user in a fresh DB
    me = client.get("/auth/me", headers=admin).json()
    assert me["role"] == "admin"
    viewer = auth(client, f"v{uid()}@x.com")
    vid = client.get("/auth/me", headers=viewer).json()["id"]
    # viewer cannot create datasets or change roles
    assert client.post("/datasets", json={"name": f"d{uid()}"}, headers=viewer).status_code == 403
    assert client.patch(f"/users/{vid}/role?role=admin", headers=viewer).status_code == 403


def _engineer(client):
    # first-ever user is admin in a fresh DB; promote a new user explicitly via an admin
    boot = auth(client, "boot@x.com")  # idempotent register/login
    me = client.get("/auth/me", headers=boot).json()
    assert me["role"] == "admin"
    eng = auth(client, f"e{uid()}@x.com")
    eid = client.get("/auth/me", headers=eng).json()["id"]
    assert client.patch(f"/users/{eid}/role?role=engineer", headers=boot).status_code == 200
    return boot, eng


def test_ingest_and_profile(client):
    admin, eng = _engineer(client)
    name = f"orders_{uid()}"
    ds = client.post("/datasets", json={"name": name}, headers=eng).json()
    assert client.post("/datasets", json={"name": name}, headers=eng).status_code == 409
    recs = [{"amount": float(i), "city": "A" if i % 2 else "B", "note": None if i % 4 == 0 else "x"} for i in range(1, 101)]
    r = client.post(f"/datasets/{ds['id']}/batches", json={"records": recs}, headers=eng)
    assert r.status_code == 201
    p = r.json()["batch"]["profile"]
    assert p["row_count"] == 100
    assert p["columns"]["amount"]["dtype"] == "numeric" and p["columns"]["amount"]["mean"] == 50.5
    assert p["columns"]["city"]["top_values"] == {"A": 50, "B": 50}
    assert p["columns"]["amount"]["psi"] < 0.01   # first batch is the reference
    assert abs(p["columns"]["note"]["null_rate"] - 0.25) < 1e-9
    listed = client.get(f"/datasets/{ds['id']}/batches", headers=admin).json()
    assert len(listed) == 1


def test_ingest_validation(client):
    _, eng = _engineer(client)
    ds = client.post("/datasets", json={"name": f"v{uid()}"}, headers=eng).json()
    assert client.post(f"/datasets/{ds['id']}/batches", json={"records": []}, headers=eng).status_code == 422
    assert client.post("/datasets/99999/batches", json={"records": [{"a": 1}]}, headers=eng).status_code == 404
