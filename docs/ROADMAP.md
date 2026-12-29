# Roadmap

**Now (done):** six detectors, incident workflow, auto-resolve, analytics, API keys, CSV upload, live dashboard, verified explanations, audit and hardening.

**Next**
- Seasonality-aware baselines (hour-of-day and day-of-week profiles) so quiet nights are not flagged
- Real-data validation on public datasets, with results published in the README
- Connectors: pull from PostgreSQL, S3 and Google Cloud Storage on a schedule
- Per-column thresholds and per-dataset sensitivity

**Later**
- HTTP-only cookie sessions through a same-origin proxy, plus a Content-Security-Policy
- Alembic migrations, Redis-backed rate limiting, background workers
- Email and Slack digests, incident comments and assignment
- Dense-embedding drift for text columns
