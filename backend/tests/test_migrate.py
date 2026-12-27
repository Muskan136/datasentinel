import sqlite3, tempfile
from sqlalchemy import create_engine, inspect
from app.migrate import ensure_columns


def test_old_database_gets_new_column():
    path = tempfile.mkdtemp() + "/old.db"
    c = sqlite3.connect(path)       # the schema an earlier release created (no baseline_batch_id)
    c.execute("CREATE TABLE datasets (id INTEGER PRIMARY KEY, name TEXT, owner_id INTEGER, created_at TEXT, reference JSON, webhook_url TEXT)")
    c.execute("INSERT INTO datasets (id, name, owner_id) VALUES (1, 'orders-demo', 1)")
    c.commit(); c.close()
    eng = create_engine(f"sqlite:///{path}")
    assert ensure_columns(eng) == ["datasets.baseline_batch_id", "datasets.clean_streak"]
    assert "baseline_batch_id" in {c["name"] for c in inspect(eng).get_columns("datasets")}
    assert ensure_columns(eng) == []                         # idempotent
    with eng.connect() as conn:
        assert conn.exec_driver_sql("SELECT name FROM datasets").scalar() == "orders-demo"   # data kept
