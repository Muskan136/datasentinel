# Backend (FastAPI)

```
app/main.py       routes, middleware (headers, size limit, CORS), ingestion pipeline, overview, analytics, activity, AI endpoints
app/checks.py     the six detectors as pure functions (schema, volume, nulls, drift, freshness, anomaly)
app/profiler.py   turns a batch into a compact profile; builds the fixed drift reference
app/explain.py    template and model explanations with number verification
app/ai.py         context builder and verified answers for "Ask about this dataset"
app/alerts.py     SSRF-safe webhooks
app/security.py   password hashing, JWT, API keys, roles
app/ratelimit.py  per-IP sliding-window limiter
app/migrate.py    idempotent startup migration for columns and indexes
app/demo.py       synthetic orders generator with nine injectable faults
benchmark/        fault-injection benchmark, demo seeder
tests/            42 tests
verify_all.py     end-to-end check of a running server, writes an HTML report
gen_api_docs.py   regenerates docs/API.md from the app
```

Run: `pip install -r requirements-dev.txt && pytest -q && uvicorn app.main:app --reload` then open `/docs`.
Configuration is by environment variables; see `.env.example`.
