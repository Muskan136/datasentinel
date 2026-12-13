"""Fills a running API with a realistic demo stream containing a few injected faults.

    python -m benchmark.seed_demo http://localhost:8000 admin@demo.dev password123
The first user registered on a fresh deployment is the admin; run this once after deploying.
"""
import json, sys, urllib.request
import numpy as np
from .generator import make_batch
from .sdk import Client


def register(base, email, pw):
    req = urllib.request.Request(base + "/auth/register", data=json.dumps({"email": email, "password": pw}).encode(),
                                 headers={"content-type": "application/json"})
    try:
        urllib.request.urlopen(req, timeout=30).read()
    except Exception:
        pass   # already registered


if __name__ == "__main__":
    base, email, pw = (sys.argv + ["http://localhost:8000", "admin@demo.dev", "password123"][len(sys.argv) - 1:])[1:4]
    register(base, email, pw)
    c = Client(base, email, pw)
    rng = np.random.default_rng(42)
    plan = {12: "null_spike", 16: "unit_change", 20: "volume_drop", 24: "category_shift", 27: "column_dropped"}
    for i in range(30):
        r = c.send("orders", make_batch(rng, plan.get(i)))
        print(i, plan.get(i, "-"), [x["check"] for x in r["incidents"]])
    # a viewer account for read-only demos
    register(base, "viewer@demo.dev", "demo12345")
