"""Generates docs/API.md from the live FastAPI app, so the documentation can never drift from the code.  Run: python gen_api_docs.py"""
import os, pathlib
os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/_docs.db")
from app.main import app


def auth_level(route) -> str:
    names, roles = [], None
    stack = list(route.dependant.dependencies)
    while stack:
        d = stack.pop()
        names.append(getattr(d.call, "__name__", ""))
        if getattr(d.call, "__name__", "") == "dep" and getattr(d.call, "__closure__", None):
            for c in d.call.__closure__:
                if isinstance(c.cell_contents, tuple):
                    roles = c.cell_contents
        stack += d.dependencies
    if roles:
        return "/".join(roles) + " only"
    return "any signed-in user" if "current_user" in names else "public"


DESC = {
    "health": "Liveness check used by uptime monitors",
    "register": "Create an account (first real account becomes admin; password needs 8+ chars with a letter and number)",
    "login": "Exchange email and password for a token (rate limited)",
    "demo_login": "One-click public demo session (read-mostly engineer account, rate limited)",
    "change_password": "Change your own password",
    "me": "Who am I (email and role)",
    "list_users": "List all users",
    "set_role": "Change a user's role (admin, engineer, viewer)",
    "create_dataset": "Create a dataset to monitor",
    "list_datasets": "List datasets",
    "update_dataset": "Update a dataset's alert webhook (public addresses only)",
    "delete_dataset": "Delete a dataset and its incidents",
    "ingest_batch": "Send a batch of records (JSON). Checked immediately; returns any new incidents",
    "upload_csv": "Send a CSV file as one batch",
    "list_batches": "Recent batches with their stored statistical profiles",
    "run_freshness": "Run the freshness check now",
    "summary": "Health score, open incidents and chart time series for one dataset",
    "reset_baseline": "Accept current data as the new normal and resolve open incidents",
    "test_alert": "Send a test message to the dataset's webhook",
    "simulate": "Demo only: send one healthy or faulty batch to the orders-demo dataset",
    "seed_demo": "Admin: load the sample orders-demo dataset",
    "overview": "All datasets with health, open incidents and last data time in one call",
    "analytics": "Incident counts by check and day, time to resolve, most affected columns",
    "ai_status": "Whether AI answers are enabled on this server",
    "ask_dataset": "Ask a plain-English question about a dataset (needs ANTHROPIC_API_KEY; numbers are verified)",
    "list_incidents": "List incidents, filter by status or dataset",
    "update_incident": "Acknowledge or resolve an incident",
    "explain_incident": "Generate an evidence-verified explanation",
    "export_incidents": "Download incidents as CSV",
    "create_key": "Create an API key (shown once)",
    "list_keys": "List your API keys (never the secrets)",
    "delete_key": "Revoke an API key",
}
rows = []
for r in app.routes:
    if not hasattr(r, "methods") or r.path in ("/openapi.json", "/docs", "/docs/oauth2-redirect", "/redoc"):
        continue
    for m in sorted(r.methods - {"HEAD", "OPTIONS"}):
        doc = (r.endpoint.__doc__ or "").strip().split("\n")[0]
        rows.append((r.path, m, auth_level(r), DESC.get(r.name) or doc or r.name.replace("_", " ")))
rows.sort(key=lambda x: (x[0].split("/")[1], x[0], x[1]))
out = ["# API reference", "", "Generated from the running application by `backend/gen_api_docs.py`. Interactive docs with try-it-out: `/docs` on the API server.", "",
       "Authentication: send `Authorization: Bearer <token>`, where the token is a login JWT or an API key starting with `ds_` (Settings page).", "",
       "| Method | Path | Who can call it | What it does |", "|---|---|---|---|"]
out += [f"| `{m}` | `{p}` | {a} | {d} |" for p, m, a, d in rows]
out += ["", f"{len(rows)} endpoints. Errors use standard HTTP codes: 401 not signed in, 403 role not allowed, 404 not found, 409 conflict, 413 too large, 422 invalid input, 429 rate limited, 503 AI not configured."]
pathlib.Path("../docs/API.md").write_text("\n".join(out) + "\n")
print(len(rows), "endpoints documented")
