"""Synthetic 'orders' stream with labelled, injectable faults (ground truth for the benchmark and the demo)."""
import numpy as np

CITIES = ["Pune", "Delhi", "Mumbai", "Bhopal", "Jabalpur", "Chennai"]
P = [0.28, 0.24, 0.22, 0.10, 0.08, 0.08]

# fault name -> (expected check family, description)
FAULTS = {
    "null_spike": ("nulls", "40% of amount values become null"),
    "column_dropped": ("schema", "quantity column disappears"),
    "type_change": ("schema", "amount arrives as text"),
    "volume_drop": ("volume", "only 20% of the usual rows arrive"),
    "volume_spike": ("volume", "3x the usual rows (replayed data)"),
    "unit_change": ("drift", "amount switches from rupees to paise (x100)"),
    "major_drift": ("drift", "amount mean shifts by +1 sigma (log space)"),
    "subtle_drift": ("drift", "amount mean shifts by +0.3 sigma (log space)"),
    "category_shift": ("drift", "city mix collapses to two cities"),
}


def make_batch(rng, fault=None, base_rows=500):
    n = max(20, int(rng.normal(base_rows, 0.04 * base_rows)))
    if fault == "volume_drop":
        n = int(n * 0.2)
    if fault == "volume_spike":
        n *= 3
    mu = {"major_drift": 3.5 + 0.5, "subtle_drift": 3.5 + 0.15}.get(fault, 3.5)
    amount = rng.lognormal(mu, 0.5, n)
    if fault == "unit_change":
        amount = amount * 100
    p = [0.5, 0.5, 0, 0, 0, 0] if fault == "category_shift" else P
    cities = rng.choice(CITIES, n, p=p)
    qty = rng.poisson(2, n) + 1
    coupon_null = rng.random(n) < 0.05
    amount_null = rng.random(n) < 0.4 if fault == "null_spike" else np.zeros(n, bool)
    recs = []
    for i in range(n):
        r = {"order_id": i, "amount": None if amount_null[i] else float(amount[i]), "quantity": int(qty[i]),
             "city": str(cities[i]), "coupon": None if coupon_null[i] else "SAVE10"}
        if fault == "type_change" and r["amount"] is not None:
            r["amount"] = f"{r['amount']:.2f}"
        if fault == "column_dropped":
            del r["quantity"]
        recs.append(r)
    return recs
