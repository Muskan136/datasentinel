from datetime import datetime, timedelta, timezone
import numpy as np
from app.checks import check_freshness, evaluate
from app.profiler import build_reference, profile_records


def make(rng, n=500, **kw):
    amount = rng.lognormal(3.5, 0.5, n)
    recs = [{"id": i, "amount": float(a), "city": rng.choice(["A", "B", "C"], p=[.5, .3, .2]),
             "note": None if rng.random() < 0.05 else "x"} for i, a in enumerate(amount)]
    return kw.get("mutate", lambda r: r)(recs)


def run(mutate=None, seed=0):
    rng = np.random.default_rng(seed)
    first = make(rng)
    ref = build_reference(first)
    hist = [profile_records(first, ref)] + [profile_records(make(rng), ref) for _ in range(8)]
    bad = make(rng, mutate=mutate) if mutate else make(rng)
    return evaluate(profile_records(bad, ref), hist)


def test_clean_batch_has_no_findings():
    assert run() == []


def test_null_spike():
    f = run(lambda r: [{**x, "amount": None} if i % 2 == 0 else x for i, x in enumerate(r)])
    assert any(x.check == "nulls" and x.column == "amount" and x.severity == "critical" for x in f)


def test_schema_column_dropped_and_type_change():
    f = run(lambda r: [{k: v for k, v in x.items() if k != "city"} for x in r])
    assert any(x.check == "schema" and x.column == "city" for x in f)
    f = run(lambda r: [{**x, "amount": str(x["amount"])} for x in r])
    assert any(x.check == "schema" and x.column == "amount" for x in f)


def test_volume_drop():
    f = run(lambda r: r[:100])
    assert any(x.check == "volume" and x.severity == "critical" for x in f)


def test_drift_scale_change():
    f = run(lambda r: [{**x, "amount": x["amount"] * 100} for x in r])
    assert any(x.check == "drift" and x.column == "amount" and x.severity == "critical" for x in f)


def test_category_shift():
    f = run(lambda r: [{**x, "city": "C"} for x in r])
    assert any(x.check == "drift" and x.column == "city" for x in f)


def test_freshness():
    now = datetime(2026, 1, 1, 12, tzinfo=timezone.utc)
    times = [now - timedelta(minutes=10 * i) for i in range(10, 0, -1)]   # every 10 min, last at 12:00-10min
    assert check_freshness(times, now) == []
    late = check_freshness(times, now + timedelta(minutes=45))
    assert late and late[0].severity == "warning"
    assert check_freshness(times, now + timedelta(minutes=120))[0].severity == "critical"
    assert check_freshness(times[:2], now + timedelta(days=9)) == []        # not enough history
