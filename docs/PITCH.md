# DataSentinel: startup-style one-pager

> A concept write-up for discussion. DataSentinel is a portfolio project, not a company; there are no customers or revenue, and nothing below should be read as traction.

**One line:** know when your data breaks before anyone else does.

**Problem.** Data pipelines fail silently. The cost is wrong reports, bad model predictions and hours of debugging after the damage is done.

**Solution.** Check every batch on arrival with six detectors, raise evidence-backed incidents, alert the team, and explain what likely happened using only measured numbers.

**Why now.** More decisions and ML models depend on scheduled data, while many teams still find breakage by accident. Language models make explanations cheap, but they can invent numbers, so a verifier that checks every figure is the useful part.

**What exists today (verifiable)**
- Working product: API, dashboard, auth and roles, CSV upload, API keys, analytics, automation
- 42 automated tests and 81 end-to-end checks; fault-injection benchmark: 93.8% recall, 0 false alarms in 1,418 clean batches (synthetic data)
- Public demo, source code and documentation

**If it became a product (hypothetical)**
- Free tier for a few datasets; paid plans by number of datasets and retention; team features and SSO for larger customers
- Connectors for warehouses and cloud storage; seasonality-aware baselines; managed hosting

**Risks and honest gaps:** validated on synthetic data only; no connectors; strong existing competitors; single-instance design.

**Next steps:** run it on real datasets, add connectors and seasonality handling, move to cookie sessions and Alembic migrations (see `docs/ROADMAP.md`).
