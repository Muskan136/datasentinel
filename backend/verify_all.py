"""End-to-end check of a running DataSentinel API (and optionally the website).

    python verify_all.py http://localhost:8000
    python verify_all.py https://datasentinel-9gp9.onrender.com --email admin@demo.dev --password YOURPASS --web https://datasentinel-psi.vercel.app

Without --email it registers a fresh account (the first account on an empty server becomes admin).
Everything it creates is named verify-*, and the test dataset is deleted at the end (needs an admin).
Writes verification-report.html next to the script. Standard library only.
"""
import argparse, html, json, random, time, urllib.error, urllib.request, uuid
from datetime import datetime

ap = argparse.ArgumentParser()
ap.add_argument("api")
ap.add_argument("--email"); ap.add_argument("--password"); ap.add_argument("--web"); ap.add_argument("--out", default="verification-report.html")
A = ap.parse_args()
API = A.api.rstrip("/")
rows: list[tuple[str, str, bool, str]] = []   # section, name, ok, detail
section = ""


def call(method, path, body=None, token=None, raw=False, timeout=90):
    data = json.dumps(body).encode() if body is not None else None
    h = {"content-type": "application/json"} if data else {}
    if token:
        h["authorization"] = f"Bearer {token}"
    req = urllib.request.Request(API + path, data=data, method=method, headers=h)
    try:
        r = urllib.request.urlopen(req, timeout=timeout)
        txt = r.read().decode()
        return r.status, (txt if raw else (json.loads(txt) if txt else None))
    except urllib.error.HTTPError as e:
        txt = e.read().decode()
        try:
            return e.code, json.loads(txt)
        except Exception:
            return e.code, txt


def check(name, cond, detail=""):
    rows.append((section, name, bool(cond), str(detail)[:160]))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {detail}"))
    return cond


CITIES = ["Pune", "Delhi", "Mumbai", "Bhopal", "Jabalpur", "Chennai"]


def batch(fault=None, n=500):
    n = {"volume_drop": n // 5}.get(fault, n)
    out = []
    for i in range(n):
        amt = random.lognormvariate(3.5, 0.5) * (100 if fault == "unit_change" else 1)
        r = {"order_id": i, "amount": None if fault == "null_spike" and random.random() < 0.4 else amt, "quantity": random.randint(1, 5),
             "city": random.choice(CITIES[:2]) if fault == "category_shift" else random.choices(CITIES, [28, 24, 22, 10, 8, 8])[0],
             "coupon": None if random.random() < 0.05 else "SAVE10"}
        if fault == "column_dropped":
            del r["quantity"]
        out.append(r)
    return out


random.seed(7)
uid = uuid.uuid4().hex[:6]

section = "Server"
s, d = call("GET", "/health"); check("GET /health responds ok", s == 200 and d == {"status": "ok"}, f"{s} {d}")
s, d = call("GET", "/openapi.json"); check("API documentation is published (/docs)", s == 200 and "paths" in d, s)

section = "Accounts and security"
admin_created = None
if not A.email:        # on an empty server the first account becomes admin, so create that one first
    amail = f"verify-admin-{uid}@example.com"
    s, d = call("POST", "/auth/register", {"email": amail, "password": "password123"})
    admin_created = (amail, "password123") if s == 201 else None
    check("Register the first account (becomes admin on an empty server)", s == 201 and d.get("role") == "admin", f"{s} {d}; on a server that already has users pass --email/--password of an admin")
vmail = f"verify-viewer-{uid}@example.com"
s, d = call("POST", "/auth/register", {"email": vmail, "password": "password123"}); check("Register a new account", s == 201, f"{s} {d}")
check("A normal sign-up starts as a viewer", isinstance(d, dict) and d.get("role") == "viewer", d)
s, _ = call("POST", "/auth/register", {"email": vmail, "password": "password123"}); check("Duplicate email is rejected (409)", s == 409, s)
s, _ = call("POST", "/auth/register", {"email": "bad", "password": "x"}); check("Invalid input is rejected (422)", s == 422, s)
s, _ = call("POST", "/auth/register", {"email": f"weak-{uid}@example.com", "password": "12345678"}); check("Weak password (no letter) is rejected (422)", s == 422, s)
s, d = call("POST", "/auth/login", {"email": vmail, "password": "password123"}); vtok = d.get("access_token") if s == 200 else None
check("Login returns a token", bool(vtok), s)
s, _ = call("POST", "/auth/login", {"email": vmail, "password": "wrongpass1"}); check("Wrong password is rejected (401)", s == 401, s)
s, d = call("GET", "/auth/me", token=vtok); check("GET /auth/me returns the account", s == 200 and d["email"] == vmail, s)
try:
    hdr = urllib.request.urlopen(API + "/health", timeout=60).headers
    check("Security headers are sent (nosniff, frame deny)", hdr.get("X-Content-Type-Options") == "nosniff" and hdr.get("X-Frame-Options") == "DENY", dict(hdr))
except Exception as e:
    check("Security headers are sent (nosniff, frame deny)", False, e)
s, _ = call("POST", "/auth/password", {"current_password": "password123", "new_password": "newpass456"}, vtok); check("Change password", s == 200, s)
s, _ = call("POST", "/auth/login", {"email": vmail, "password": "password123"}); check("Old password no longer works", s == 401, s)
s, d = call("POST", "/auth/login", {"email": vmail, "password": "newpass456"}); vtok = d.get("access_token", vtok); check("New password works", s == 200, s)
s, _ = call("GET", "/datasets"); check("Protected route without a token is rejected (401)", s == 401, s)
s, _ = call("GET", "/datasets", token="junk"); check("Invalid token is rejected (401)", s == 401, s)

creds = (A.email, A.password) if A.email else admin_created
atok = None
if creds:
    s, d = call("POST", "/auth/login", {"email": creds[0], "password": creds[1]}); atok = d.get("access_token") if s == 200 else None
    check("Admin login", bool(atok), s)
    s, d = call("GET", "/auth/me", token=atok)
    if not (s == 200 and d["role"] == "admin"):
        check("Account has admin rights (needed for the checks below)", False, "use an admin account")
        atok = None
else:
    check("Admin credentials available (needed for the checks below)", False, "run again with --email and --password of an admin account")

if atok:
    section = "Datasets and ingestion"
    ds_name = f"verify-{uid}"
    s, d = call("POST", "/datasets", {"name": ds_name}, atok); check("Create a dataset", s == 201, f"{s} {d}"); did = d.get("id") if s == 201 else None
    s, _ = call("POST", "/datasets", {"name": ds_name}, atok); check("Duplicate dataset name is rejected (409)", s == 409, s)
    s, d = call("GET", "/datasets", token=atok); check("List datasets", s == 200 and any(x["name"] == ds_name for x in d), s)
    clean_ok = True
    for i in range(8):
        s, d = call("POST", f"/datasets/{did}/batches", {"records": batch()}, atok)
        clean_ok &= s == 201 and d["incidents"] == []
    check("8 healthy batches ingest with zero false alarms", clean_ok)
    s, _ = call("POST", f"/datasets/{did}/batches", {"records": []}, atok); check("Empty batch is rejected (422)", s == 422, s)
    s, _ = call("POST", "/datasets/999999/batches", {"records": [{"a": 1}]}, atok); check("Unknown dataset gives 404", s == 404, s)

    section = "Detection (fault injection over HTTP)"
    for fault, expect in [("null_spike", "nulls"), (None, None), ("column_dropped", "schema"), (None, None), ("volume_drop", "volume"), (None, None), ("unit_change", "drift"), (None, None), ("category_shift", "drift")]:
        s, d = call("POST", f"/datasets/{did}/batches", {"records": batch(fault)}, atok)
        found = [i["check"] for i in d["incidents"]] if s == 201 else []
        if fault:
            check(f"Fault '{fault}' is caught as a {expect} incident", expect in found, f"found {found}")
        else:
            check("Healthy batch after a fault raises no new incident", s == 201 and found == [], f"found {found}")

    section = "Incidents and health"
    s, d = call("GET", f"/datasets/{did}/summary", token=atok); check("Summary shows a reduced health score", s == 200 and d["health"] < 100 and d["open_incidents"]["critical"] >= 4, d if s != 200 else f"health {d['health']}, {d['open_incidents']}")
    check("Summary has a time series for charts", s == 200 and len(d["series"]) >= 17, len(d["series"]) if s == 200 else s)
    s, inc = call("GET", f"/incidents?dataset_id={did}&status=open", token=atok); check("List open incidents with filters", s == 200 and len(inc) >= 4, s)
    iid = inc[0]["id"] if s == 200 and inc else None
    s, d = call("POST", f"/incidents/{iid}/explain", token=atok); check("Explanation is generated and its numbers verified", s == 200 and d["explanation"]["grounded"] is True, d if s != 200 else d["explanation"]["source"])
    s, d = call("PATCH", f"/incidents/{iid}", {"status": "acknowledged"}, atok); check("Acknowledge an incident", s == 200 and d["status"] == "acknowledged", s)
    s, d = call("PATCH", f"/incidents/{iid}", {"status": "resolved"}, atok); check("Resolve an incident", s == 200 and d["status"] == "resolved", s)
    s, _ = call("PATCH", f"/incidents/{iid}", {"status": "nope"}, atok); check("Invalid status is rejected (422)", s == 422, s)
    s, d = call("GET", f"/datasets/{did}/batches?limit=5", token=atok); check("List recent batches with profiles", s == 200 and len(d) == 5 and "columns" in d[0]["profile"], s)
    s, d = call("POST", f"/datasets/{did}/check-freshness", token=atok); check("Freshness check runs", s == 200 and isinstance(d, list), s)
    s, d = call("GET", f"/export/incidents.csv?dataset_id={did}", token=atok, raw=True); check("Export incidents as CSV", s == 200 and d.startswith("id,dataset_id"), s)

    section = "Settings, keys and baselines"
    s, d = call("PATCH", f"/datasets/{did}", {"webhook_url": "http://127.0.0.1:9/hook"}, atok); check("Internal webhook addresses are rejected (SSRF guard)", s == 422, f"{s} {d}")
    s, d = call("POST", f"/datasets/{did}/test-alert", token=atok); check("Test alert never crashes (reports delivery result)", s == 200 and d["sent"] in (True, False), s)
    s, d = call("POST", "/api-keys", {"name": f"verify-{uid}"}, atok); key = d.get("key") if s == 200 else None; kid = d.get("id") if s == 200 else None
    check("Create an API key", bool(key and key.startswith("ds_")), s)
    s, d = call("GET", "/auth/me", token=key); check("API key authenticates like a login", s == 200, s)
    s, d = call("GET", "/api-keys", token=atok); check("Key list never reveals the secret", s == 200 and all("key" not in k for k in d), s)
    s, _ = call("DELETE", f"/api-keys/{kid}", token=atok); check("Revoke an API key", s == 204, s)
    s, _ = call("GET", "/auth/me", token=key); check("Revoked key stops working (401)", s == 401, s)
    s, d = call("POST", f"/datasets/{did}/reset-baseline", token=atok); check("Reset baseline ('new normal') resolves open incidents", s == 200 and "resolved_incidents" in d, s)
    s, d = call("POST", f"/datasets/{did}/batches", {"records": batch("unit_change")}, atok); check("After a reset the next batch starts a new reference", s == 201 and d["incidents"] == [], d if s != 201 else d["incidents"])

    section = "Analytics, AI and automation"
    s, d = call("GET", "/overview", token=atok); check("Overview returns every dataset in one call", s == 200 and any(o["dataset"]["id"] == did for o in d), s)
    s, d = call("GET", "/overview", token=atok); mine = next((o for o in d if o["dataset"]["id"] == did), None) if s == 200 else None
    check("Overview includes a sparkline trend with flagged batches", bool(mine) and len(mine["trend"]) >= 10 and any(t["flagged"] for t in mine["trend"]), s)
    s, d = call("GET", "/activity?limit=10", token=atok); check("Live activity feed lists newest incidents and batches", s == 200 and len(d) >= 5 and {e["type"] for e in d} <= {"incident", "batch"}, s)
    s, d = call("GET", f"/analytics?days=7&dataset_id={did}", token=atok); check("Analytics: incidents by check, trend and top columns", s == 200 and d["total"] >= 4 and len(d["daily"]) == 7 and "drift" in d["by_check"], s)
    s, d = call("GET", "/ai/status", token=atok); ai_on = s == 200 and d["enabled"]; check("AI status endpoint reports whether a key is configured", s == 200 and "enabled" in d, s)
    s, d = call("POST", f"/datasets/{did}/ask", {"question": "What is wrong with this dataset?"}, atok)
    check("Ask-AI answers with verified numbers when a key is set, and says so plainly when it is not", (s == 200 and "grounded" in d) if ai_on else (s == 503 and "ANTHROPIC_API_KEY" in str(d)), f"{s} {d}")
    s, d = call("POST", "/datasets", {"name": f"verify-auto-{uid}"}, atok); aid = d.get("id") if s == 201 else None
    for _ in range(8):
        call("POST", f"/datasets/{aid}/batches", {"records": batch()}, atok)
    call("POST", f"/datasets/{aid}/batches", {"records": batch("null_spike")}, atok)
    s, d = call("GET", f"/datasets/{aid}/summary", token=atok); was_open = s == 200 and d["open_incidents"]["critical"] >= 1
    for _ in range(3):
        call("POST", f"/datasets/{aid}/batches", {"records": batch()}, atok)
    s, d = call("GET", f"/datasets/{aid}/summary", token=atok)
    s2, inc2 = call("GET", f"/incidents?dataset_id={aid}", token=atok)
    check("Automation: 3 clean batches in a row auto-resolve the incident", was_open and s == 200 and d["open_incidents"]["critical"] == 0 and d["health"] == 100 and any(i["auto_resolved"] for i in inc2), d if s == 200 else s)
    if aid:
        call("DELETE", f"/datasets/{aid}", token=atok)

    section = "Roles and team"
    s, d = call("GET", "/users", token=atok); check("Admin can list users", s == 200 and any(u["email"] == vmail for u in d), s)
    vid = next((u["id"] for u in d if u["email"] == vmail), None) if s == 200 else None
    s, _ = call("POST", "/datasets", {"name": f"verify-viewer-{uid}"}, vtok); check("Viewer cannot create datasets (403)", s == 403, s)
    s, d = call("GET", "/datasets", token=vtok); check("Viewer can read datasets", s == 200, s)
    s, _ = call("PATCH", f"/incidents/{iid}", {"status": "open"}, vtok); check("Viewer cannot change incidents (403)", s == 403, s)
    s, _ = call("GET", "/users", token=vtok); check("Viewer cannot list users (403)", s == 403, s)
    s, d = call("PATCH", f"/users/{vid}/role?role=engineer", token=atok); check("Admin can promote a viewer to engineer", s == 200 and d["role"] == "engineer", s)
    s, d = call("POST", "/datasets", {"name": f"verify-eng-{uid}"}, vtok); check("Promoted user can now create datasets", s == 201, s)
    if s == 201:
        call("DELETE", f"/datasets/{d['id']}", token=atok)

    section = "Public demo"
    s, d = call("POST", "/auth/demo"); dtok = d.get("access_token") if s == 200 else None; check("One-click demo login works", bool(dtok), s)
    s, d = call("GET", "/datasets", token=dtok); demo = next((x for x in d if x["name"] == "orders-demo"), None) if s == 200 else None; check("Demo dataset orders-demo is available", bool(demo), s)
    if demo:
        s, d = call("POST", f"/datasets/{demo['id']}/simulate", {"fault": "null_spike"}, dtok); check("Fault simulator catches an injected null spike", s == 201 and any(i["check"] == "nulls" for i in d["incidents"]), s)
    s, _ = call("POST", "/datasets", {"name": f"verify-demo-{uid}"}, dtok); check("Demo account cannot create datasets (403)", s == 403, s)

    section = "Cleanup"
    s, _ = call("DELETE", f"/datasets/{did}", token=atok); check("Admin can delete the test dataset", s == 204, s)
    s, _ = call("GET", f"/datasets/{did}/summary", token=atok); check("Deleted dataset is gone (404)", s == 404, s)

if A.web:
    section = "Website pages"
    for path, needle in [("/", "Know when your data breaks"), ("/login", None), ("/datasets", None), ("/incidents", None), ("/settings", None), ("/team", None), ("/robots.txt", "Sitemap"), ("/sitemap.xml", "urlset"), ("/opengraph-image", None)]:
        try:
            r = urllib.request.urlopen(urllib.request.Request(A.web.rstrip("/") + path, headers={"user-agent": "verify"}), timeout=60)
            body = r.read().decode("utf-8", "ignore") if "image" not in r.headers.get("content-type", "") else ""
            check(f"{path} loads (200)" + (" with expected content" if needle else ""), r.status == 200 and (needle is None or needle in body), r.status)
        except Exception as e:
            check(f"{path} loads (200)", False, e)

passed = sum(1 for r in rows if r[2])
print(f"\n{passed}/{len(rows)} checks passed")
cls = lambda ok: "pass" if ok else "fail"
out, last = [], None
for sec, name, ok, det in rows:
    if sec != last:
        out.append(f'<tr class="sec"><td colspan="3">{html.escape(sec)}</td></tr>'); last = sec
    out.append(f'<tr><td class="{cls(ok)}">{"PASS" if ok else "FAIL"}</td><td>{html.escape(name)}</td><td class="d">{html.escape(det) if not ok else ""}</td></tr>')
page = f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DataSentinel verification report</title>
<style>body{{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:2rem auto;padding:0 1rem;color:#0f1b2d}}h1{{margin-bottom:.2rem}}table{{border-collapse:collapse;width:100%}}td{{padding:.4rem .6rem;border-bottom:1px solid #dde3ea;vertical-align:top}}
.sec td{{background:#f0f3f7;font-weight:600;padding-top:.8rem}}.pass{{color:#1b8a6b;font-weight:700;width:3.5rem}}.fail{{color:#c62f2f;font-weight:700;width:3.5rem}}.d{{color:#5b6b7f;font-size:13px}}.sum{{font-size:1.4rem;font-weight:700;color:{'#1b8a6b' if passed == len(rows) else '#c62f2f'}}}</style>
<h1>DataSentinel verification report</h1><p>Target API: <b>{html.escape(API)}</b>{' &middot; website: <b>' + html.escape(A.web) + '</b>' if A.web else ''}<br>Run: {datetime.now().strftime('%Y-%m-%d %H:%M')}</p>
<p class="sum">{passed} of {len(rows)} checks passed</p><table>{''.join(out)}</table>
<p class="d">Generated by verify_all.py. Re-run it any time: <code>python verify_all.py &lt;api-url&gt; --email you --password pass --web &lt;site-url&gt;</code></p></html>"""
open(A.out, "w", encoding="utf-8").write(page)
print("report:", A.out)
raise SystemExit(0 if passed == len(rows) else 1)
