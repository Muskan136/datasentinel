"""Tiny startup migration for databases created by an earlier release.

SQLAlchemy's create_all() creates missing tables but never alters existing ones, so columns and indexes added in
later releases are applied here (idempotent). A full migration tool such as Alembic is on the roadmap.
"""
from sqlalchemy import inspect, text

ADDED_COLUMNS = [
    ("datasets", "baseline_batch_id", "INTEGER"),
    ("datasets", "clean_streak", "INTEGER DEFAULT 0"),
    ("incidents", "auto_resolved", "BOOLEAN DEFAULT FALSE"),
]
ADDED_INDEXES = [
    ("ix_incidents_ds_status", "incidents", "dataset_id, status"),
    ("ix_batches_ds_id", "batches", "dataset_id, id"),
]


def ensure_columns(engine) -> list[str]:
    done = []
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    for table, col, ddl in ADDED_COLUMNS:
        if table in tables and col not in {c["name"] for c in insp.get_columns(table)}:
            with engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}"))
            done.append(f"{table}.{col}")
    for name, table, cols in ADDED_INDEXES:
        if table in tables:
            with engine.begin() as conn:
                conn.execute(text(f"CREATE INDEX IF NOT EXISTS {name} ON {table} ({cols})"))
    return done
