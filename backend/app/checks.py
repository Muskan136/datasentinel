"""Detection engine: pure functions (no DB) so they are easy to test and benchmark.

evaluate(profile, history) compares one batch profile to recent history and returns Findings.
"""
from dataclasses import dataclass, field
from datetime import datetime, timezone
import numpy as np

SEV_RANK = {"info": 0, "warning": 1, "critical": 2}
BASELINE_WINDOW = 10
MIN_HISTORY = 3
PSI_WARN, PSI_CRIT = 0.15, 0.25


@dataclass
class Finding:
    check: str
    severity: str
    column: str | None
    message: str
    evidence: dict = field(default_factory=dict)


def _robust(values):
    a = np.asarray(values, float)
    med = float(np.median(a))
    return med, float(1.4826 * np.median(np.abs(a - med)))


def _baseline_schema(history):
    """Majority schema over the recent window, so one bad batch doesn't become the new normal."""
    window = history[-BASELINE_WINDOW:]
    seen: dict[str, list[str]] = {}
    for p in window:
        for c, i in p["columns"].items():
            seen.setdefault(c, []).append(i["dtype"])
    base = {}
    for c, kinds in seen.items():
        if len(kinds) * 2 > len(window):
            base[c] = max(set(kinds), key=kinds.count)
    return base


def check_schema(profile, history):
    if not history:
        return []
    base, cur = _baseline_schema(history), profile["columns"]
    out = []
    for c in base.keys() - cur.keys():
        out.append(Finding("schema", "critical", c, f"Column '{c}' disappeared from the data", {"column": c, "previous_dtype": base[c]}))
    for c in cur.keys() - base.keys():
        out.append(Finding("schema", "warning", c, f"New column '{c}' appeared", {"column": c, "dtype": cur[c]["dtype"]}))
    for c in cur.keys() & base.keys():
        if cur[c]["dtype"] != base[c]:
            out.append(Finding("schema", "critical", c, f"Column '{c}' changed type from {base[c]} to {cur[c]['dtype']}",
                               {"column": c, "previous_dtype": base[c], "current_dtype": cur[c]["dtype"]}))
    return out


def check_volume(profile, history):
    h = [p["row_count"] for p in history[-BASELINE_WINDOW:]]
    if len(h) < MIN_HISTORY:
        return []
    med, scale = _robust(h)
    scale = max(scale, 0.05 * med, 1.0)
    rows = profile["row_count"]
    ratio = rows / med if med else float("inf")
    z = (rows - med) / scale
    ev = {"row_count": rows, "baseline_median": med, "ratio": round(ratio, 3), "robust_z": round(z, 2)}
    if ratio < 0.5 or ratio > 2.0:
        return [Finding("volume", "critical", None, f"Row count {rows} is {ratio:.0%} of the usual {med:.0f}", ev)]
    if abs(z) >= 4:
        return [Finding("volume", "warning", None, f"Row count {rows} is unusual versus the typical {med:.0f}", ev)]
    return []


def check_nulls(profile, history):
    out = []
    window = history[-BASELINE_WINDOW:]
    if len(window) < MIN_HISTORY:
        return out
    for c, info in profile["columns"].items():
        h = [p["columns"][c]["null_rate"] for p in window if c in p["columns"]]
        if len(h) < MIN_HISTORY:
            continue
        med, scale = _robust(h)
        scale = max(scale, 0.02)
        delta = info["null_rate"] - med
        ev = {"column": c, "null_rate": round(info["null_rate"], 4), "baseline_null_rate": round(med, 4)}
        if delta >= 0.20:
            out.append(Finding("nulls", "critical", c, f"Null rate of '{c}' jumped to {info['null_rate']:.0%} (usually {med:.0%})", ev))
        elif delta >= 0.05 and delta / scale >= 5:
            out.append(Finding("nulls", "warning", c, f"Null rate of '{c}' rose to {info['null_rate']:.0%} (usually {med:.0%})", ev))
    return out


def check_drift(profile, history):
    if profile["row_count"] < 50 or not history:
        return []
    out = []
    for c, info in profile["columns"].items():
        p = info.get("psi")
        if p is None or info.get("id_like"):
            continue
        ev = {"column": c, "psi": round(p, 4), "dtype": info["dtype"]}
        if info["dtype"] == "numeric":
            ev["mean"] = info.get("mean")
        if p >= PSI_CRIT:
            out.append(Finding("drift", "critical", c, f"Distribution of '{c}' has drifted strongly (PSI {p:.2f})", ev))
        elif p >= PSI_WARN:
            out.append(Finding("drift", "warning", c, f"Distribution of '{c}' has drifted moderately (PSI {p:.2f})", ev))
    return out


def _vector(profile, kinds):
    """Fixed-length metric vector; None if the batch's columns/types don't match `kinds`."""
    v = [float(profile["row_count"])]
    for c, kind in kinds.items():
        i = profile["columns"].get(c)
        if i is None or i["dtype"] != kind:
            return None
        v.append(i["null_rate"])
        if kind == "numeric":
            v += [i.get("mean") or 0.0, i.get("std") or 0.0]
    return v


def check_anomaly(profile, history):
    """Multivariate Isolation Forest over batch-level metrics; catches combinations single checks miss."""
    if len(history) < 15:
        return []
    from sklearn.ensemble import IsolationForest
    from sklearn.preprocessing import StandardScaler
    kinds = {c: profile["columns"][c]["dtype"] for c in sorted(profile["columns"])}
    rows = [_vector(p, kinds) for p in history[-40:]]
    rows = [r for r in rows if r is not None]
    cur = _vector(profile, kinds)
    if len(rows) < 15 or cur is None:
        return []
    sc = StandardScaler().fit(rows)
    model = IsolationForest(n_estimators=60, random_state=0).fit(sc.transform(rows))
    score = float(model.score_samples(sc.transform([cur]))[0])
    if score < -0.70:
        return [Finding("anomaly", "info", None, f"Batch looks unusual overall versus recent history (anomaly score {score:.2f})", {"anomaly_score": round(score, 3)})]
    return []


def evaluate(profile: dict, history: list[dict]) -> list[Finding]:
    findings = check_schema(profile, history) + check_volume(profile, history) + check_nulls(profile, history) + check_drift(profile, history)
    if not findings:
        findings = check_anomaly(profile, history)   # only report the weak signal if nothing sharper fired
    return findings


def check_freshness(batch_times: list[datetime], now: datetime | None = None) -> list[Finding]:
    """Flags a dataset whose newest batch is much older than its usual cadence."""
    if len(batch_times) < 4:
        return []
    now = now or datetime.now(timezone.utc)
    ts = sorted(t if t.tzinfo else t.replace(tzinfo=timezone.utc) for t in batch_times)
    gaps = [(b - a).total_seconds() for a, b in zip(ts, ts[1:])]
    med = float(np.median(gaps[-BASELINE_WINDOW:]))
    age = (now - ts[-1]).total_seconds()
    ev = {"seconds_since_last_batch": round(age), "typical_interval_seconds": round(med)}
    if med <= 0:
        return []
    if age > 6 * med:
        return [Finding("freshness", "critical", None, f"No new data for {age/60:.0f} min (usually every {med/60:.0f} min)", ev)]
    if age > 3 * med:
        return [Finding("freshness", "warning", None, f"Data is late: {age/60:.0f} min since last batch (usually {med/60:.0f} min)", ev)]
    return []
