<div align="center">

# 🛡️ DataSentinel

**Data & ML monitoring that explains what broke.**
Catches schema changes, null spikes, volume drops, drift and stale data the moment a batch arrives, then explains each incident using only numbers it actually measured.

[![CI](https://github.com/Muskan136/datasentinel/actions/workflows/ci.yml/badge.svg)](https://github.com/Muskan136/datasentinel/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

### [🚀 Try the live demo](https://datasentinel-psi.vercel.app) · [📖 API docs](https://datasentinel-9gp9.onrender.com/docs) · [💻 Source](https://github.com/Muskan136/datasentinel)

</div>

| | |
|---|---|
| **Website** | https://datasentinel-psi.vercel.app |
| **API and docs** | https://datasentinel-9gp9.onrender.com/docs |
| **Source** | https://github.com/Muskan136/datasentinel |
| **Status** | Free hosting sleeps when idle, so the first request can take about 30 seconds |

> **No sign-up needed.** Open the demo, go to `orders-demo`, click **Null spike** and watch the incident, health gauge and charts react in real time.
> The API runs on a free server that sleeps when idle, so the very first request can take about 30 seconds.

## Why it exists
Pipelines and models fail **silently**: a column goes null, a unit changes, a feed stops, a distribution shifts. Nobody notices until a report or a prediction is wrong. DataSentinel sits at ingestion and catches these failures immediately.

## What you get

| | |
|---|---|
| **6 detection checks** | schema, volume, nulls, drift (PSI), freshness, anomaly (Isolation Forest) |
| **Incident workflow** | open → acknowledged → resolved, de-duplicated, with Slack-compatible webhook alerts for critical issues |
| **Verified explanations** | an LLM (optional key) may only use numbers from the evidence, and the app checks every number it writes against that evidence |
| **Live dashboard** | sidebar layout, auto-refreshing, live activity feed, sparklines, animated health gauge, batch-history strip, charts you can click to inspect a batch, command palette (`Ctrl K`) and keyboard shortcuts, light/dark theme, mobile tab bar |
| **Bring your own data** | drag-and-drop CSV upload, a Python SDK, and long-lived API keys for pipelines |
| **Operations** | "accept as new normal" baseline reset, incident export to CSV, per-dataset alert webhooks with a test button |
| **Analytics** | incidents per day, which checks fire most, most affected columns, average time to resolve |
| **AI that never fakes it** | "Ask about this dataset" answers from measured data and verifies every number; it is switched off, and says so, until you set `ANTHROPIC_API_KEY` |
| **Automation** | incidents auto-resolve after 3 clean batches; scheduled freshness sweeps; webhook alerts |
| **Try-it simulator** | inject nine kinds of faults into a demo dataset and see them caught instantly |
| **Roles & auth** | JWT login, scrypt-hashed passwords, admin / engineer / viewer, team management page |
| **Privacy by design** | stores compact statistics per batch, never raw rows |

## Results
Measured by **fault injection**: 60 streams × 30 batches of a synthetic orders table, 322 injected faults, 1,418 clean batches, using the real profiler and checks.

| Fault | Recall |
|---|---|
| null spike, column dropped, type change, volume drop, volume spike | 100% |
| unit change (×100), major drift (+1σ), category shift | 100% |
| subtle drift (+0.3σ) | **33%** |
| **Overall** | **93.8%** (302 of 322), each attributed to the correct check |
| **False alarms on clean batches** | **0 of 1,418** |

Reproduce it: `cd backend && python -m benchmark.run_benchmark 60`

**Honest limits:** the data is synthetic and the thresholds were tuned on this generator. An earlier version had a 19% false-alarm rate (it flagged id columns and recovery batches); excluding id-like columns and comparing against a majority baseline fixed it. Small shifts need more rows or lower thresholds. PSI uses the industry-standard 0.10 / 0.25 thresholds with a small-sample noise correction, and a dataset needs a batch of at least 100 rows before a drift reference is built. Drift is measured against the first batch, so a deliberate long-term change needs a reference reset (planned).

## Architecture
```mermaid
flowchart LR
  A[Python SDK / HTTP] --> B[FastAPI]
  B --> C[Profiler: stats only]
  C --> D[Checks: schema · volume · nulls · drift · freshness · anomaly]
  D --> E[(PostgreSQL)]
  D --> F[Incidents]
  F --> G[Webhook alerts]
  F --> H[Verified explainer]
  I[Next.js dashboard] <--> B
```

**Stack:** FastAPI · SQLAlchemy · PostgreSQL (Neon) · pandas · NumPy · scikit-learn · Next.js · TypeScript · Tailwind CSS · Recharts · Motion · Docker · GitHub Actions · Render · Vercel

## Run it locally
```bash
docker compose up --build            # API http://localhost:8000/docs, dashboard http://localhost:3000
```
Without Docker:
```bash
cd backend && pip install -r requirements-dev.txt && pytest -q && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```
The first account you register becomes the admin. On the Datasets page, **Load demo data** fills a sample stream.

## Use it from Python
```python
from datasentinel import Client            # sdk/datasentinel.py, standard library only
c = Client("http://localhost:8000", "you@example.com", "password123")
result = c.send("orders", df)              # DataFrame or list of dicts; creates the dataset if needed
print([i["message"] for i in result["incidents"]])
```

## Deploy free
1. **Database:** a free Neon project, then copy its connection string as `postgresql+psycopg2://…?sslmode=require`.
2. **API:** Render web service (Docker, root directory `backend`) with `DATABASE_URL`, `SECRET_KEY`, optional `CORS_ORIGINS`.
3. **Dashboard:** Vercel, root directory `frontend`, env `NEXT_PUBLIC_API_URL` = your Render URL.
4. **Always on:** ping `<api>/health` every 5 minutes with UptimeRobot (free).

## Tests
`cd backend && pytest -q` runs 42 tests: auth and roles, profiling, every check, the incident lifecycle, auto-resolve, analytics, rate limiting, the webhook safety guard, password rules, explainer and Ask-AI grounding, migrations, and the demo account's limits. CI also builds the frontend.

## Verify everything yourself
`backend/verify_all.py` runs 81 end-to-end checks (accounts, every endpoint, every fault type, roles, API keys, demo limits, website pages) against any running instance and writes an HTML report:
```bash
python backend/verify_all.py https://datasentinel-9gp9.onrender.com --email you@example.com --password YOURPASS --web https://datasentinel-psi.vercel.app
```

## Project structure
```
backend/app/        main.py (API) · checks.py · profiler.py · explain.py · alerts.py · security.py · demo.py
backend/benchmark/  generator.py · run_benchmark.py · seed_demo.py
backend/tests/      API, checks, incidents, explainer
frontend/app/       landing page, login, datasets, dataset detail, incidents, team
frontend/components/ Shell, Palette (Ctrl K), Simulator, Batches, Incidents, ui (gauge, heartbeat, toasts)
sdk/                datasentinel.py
```

## Documentation
| Topic | Where |
|---|---|
| Product vision, users, comparison with other tools | [docs/PRODUCT.md](docs/PRODUCT.md) |
| Startup-style one-pager (concept, no fake traction) | [docs/PITCH.md](docs/PITCH.md) |
| Getting started and FAQ | [docs/GETTING-STARTED.md](docs/GETTING-STARTED.md) · [docs/FAQ.md](docs/FAQ.md) |
| Deploy on free tiers, with troubleshooting | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Architecture and design decisions | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| API reference (generated from the code) | [docs/API.md](docs/API.md) |
| Concepts in plain language (PSI, MAD, Isolation Forest) | [docs/CONCEPTS.md](docs/CONCEPTS.md) |
| Audit: problems found and fixed | [docs/AUDIT.md](docs/AUDIT.md) · [SECURITY.md](SECURITY.md) |
| Explaining the project in an interview | [docs/INTERVIEW-GUIDE.md](docs/INTERVIEW-GUIDE.md) |
| Roadmap and changelog | [docs/ROADMAP.md](docs/ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md) |
| Project report (PDF) | [docs/DataSentinel-Project-Report.pdf](docs/DataSentinel-Project-Report.pdf) |
| Backend, frontend, SDK guides | [backend/](backend/README.md) · [frontend/](frontend/README.md) · [sdk/](sdk/README.md) |
| Example datasets and a real-data replay | [examples/](examples/README.md) |
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Roadmap
- [x] Auth, ingestion, profiling, six checks, incidents, alerts, verified explainer
- [x] Live dashboard, simulator, team management, public demo
- [x] Reference reset ("accept as new normal"), API keys, CSV upload, analytics, auto-resolve
- [ ] Per-column thresholds and scheduled data-source connectors
- [ ] HTTP-only cookie sessions through a same-origin proxy, and a Content-Security-Policy
- [ ] Alembic migrations and a shared rate-limit store
- [ ] Dense-embedding drift for text columns
- [ ] Email alerts and scheduled digests

## Author
Built by **Muskan** · [GitHub](https://github.com/Muskan136)
