# Changelog

## Unreleased
- Drift detection hardened: small-sample correction for PSI, standard 0.10 / 0.25 thresholds, no drift reference from batches under 100 rows (found by replaying a real-shaped hourly stream). Benchmark: 93.8% recall, 0 false alarms in 1,418 clean batches
- Sidebar layout, live activity feed, sparklines, interactive charts (click to inspect a batch, click the legend to hide a series), keyboard shortcuts, page transitions
- `/activity` feed and sparkline trend in `/overview`
- Startup-style documentation, examples and GitHub templates

## 1.2 (December 2026): audit and hardening
- Fixed an SSRF risk in webhooks, added rate limiting, security headers, request size limit, password rules and password change
- Auto-resolve after 3 clean batches, smoother health score, `/overview` (replaces N+1 requests), `/analytics`, optional "Ask about this dataset"
- Startup migration so existing databases upgrade safely
- Project PDF, audit report, 81 end-to-end checks

## 1.1: product features
- CSV upload, API keys, "accept as new normal", CSV export, per-dataset webhooks, team management
- Public landing page with SEO, one-click demo account, fault simulator

## 1.0: first release
- FastAPI backend, six detectors, incidents, verified explanations, Next.js dashboard, fault-injection benchmark, Docker, CI
