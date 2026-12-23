"""Tiny startup migration: add columns that newer versions need to tables created by older versions.

SQLAlchemy's create_all() makes missing tables but never alters existing ones, so a database created by an
earlier release (like a long-lived production database) would otherwise break after an upgrade.
"""
from sqlalchemy import inspect, text

ADDED_COLUMNS = [("datasets", "baseline_batch_id", "INTEGER")]


def ensure_columns(engine) -> list[str]:
    done = []
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    for table, col, ddl in ADDED_COLUMNS:
        if table in tables and col not in {c["name"] for c in insp.get_columns(table)}:
            with engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}"))
            done.append(f"{table}.{col}")
    return done
