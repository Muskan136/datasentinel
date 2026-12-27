import os, tempfile
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/test.db"
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.db import Base, engine
from app.ratelimit import limiter
limiter.enabled = False


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app) as c:
        yield c


def auth(client, email, pw="password123"):
    client.post("/auth/register", json={"email": email, "password": pw})
    tok = client.post("/auth/login", json={"email": email, "password": pw}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}
