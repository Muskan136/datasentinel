"""Replay a real dataset through DataSentinel as hourly batches.

Dataset: "Credit Card Fraud Detection" on Kaggle (creditcard.csv, 284,807 real European card transactions over two days,
columns Time, V1..V28, Amount, Class). Download it yourself from Kaggle; it is not included here.

    python examples/real_data_demo.py creditcard.csv --api https://datasentinel-9gp9.onrender.com --email you@example.com --password YOURPASS
    python examples/real_data_demo.py creditcard.csv --api http://localhost:8000 --api-key ds_...

Each hour of the two days becomes one batch (48 batches). Expect some incidents to be genuine real-world effects, for example
volume drops at night: DataSentinel has no seasonality model yet (see docs/ROADMAP.md). That is a finding worth discussing, not a bug to hide.
"""
import argparse, pathlib, sys, time

import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "sdk"))
from datasentinel import Client  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("csv")
ap.add_argument("--api", required=True)
ap.add_argument("--email"); ap.add_argument("--password"); ap.add_argument("--api-key")
ap.add_argument("--name", default="creditcard-fraud")
ap.add_argument("--max-batches", type=int, default=48)
a = ap.parse_args()

df = pd.read_csv(a.csv)
cols = [c for c in ["Amount", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "Class"] if c in df.columns]
if "Time" not in df.columns or "Amount" not in df.columns:
    sys.exit("This does not look like creditcard.csv (needs Time and Amount columns).")
df["hour"] = (df["Time"] // 3600).astype(int)
client = Client(a.api, a.email, a.password, a.api_key)
sent = 0
for hour, g in df.groupby("hour"):
    if sent >= a.max_batches:
        break
    r = client.send(a.name, g[cols])
    sent += 1
    flags = [f"{i['check']}:{i['column'] or '-'}" for i in r["incidents"]]
    print(f"hour {hour:2d}  rows {len(g):5d}  fraud rate {g['Class'].mean():.4%}  ->  {', '.join(flags) or 'clean'}")
    time.sleep(0.2)
print(f"\nDone: {sent} batches sent to dataset '{a.name}'. Open the dashboard to explore.")
