# Explaining this project in an interview

## 30-second version
"I built DataSentinel, a monitoring platform for data pipelines. Each new batch of data is profiled and checked by six detectors, such as null spikes, schema changes and distribution drift. It raises incidents with evidence, scores dataset health, alerts the team, and explains what likely went wrong using only numbers it measured. It is a FastAPI and PostgreSQL backend with a Next.js dashboard, deployed publicly, with 42 tests and a fault-injection benchmark."

## Questions to be ready for
**How does drift detection work?** I split each numeric column into ten ranges using the first batch, then compare the share of new values in each range with the reference share. PSI summarises the difference; 0.25 is critical. Identifier-like columns are excluded because they always look different. I also subtract the expected sampling noise, which matters for small batches, and refuse to build a reference from fewer than 100 rows. I found that problem by replaying a real-shaped dataset in hourly batches.

**Why use median and MAD for volume?** One bad batch shouldn't change what "normal" means. Median and MAD ignore outliers, unlike the mean and standard deviation.

**How did you test it?** Unit and integration tests for every detector and endpoint, plus a fault-injection benchmark: I broke synthetic data in nine known ways and measured recall (93.8%) and false alarms (0 in 1,418 clean batches). Subtle drift is caught only 33% of the time, which I report openly.

**What went wrong along the way?** My first version raised false alarms on 19% of clean batches because it flagged id columns and the batch right after a fault. A majority-schema baseline and excluding id-like columns fixed it. In production, adding a database column broke the live app, so I added a startup migration.

**Is the AI part real?** Explanations use a template unless an API key is set. When a model writes text, I check every number against the measured evidence and show whether it could be verified. The Ask feature is switched off, and says so, without a key.

**What would you improve?** Seasonality-aware baselines, connectors to warehouses, cookie sessions with a Content-Security-Policy, Alembic migrations, and validation on real data.

**What are the weaknesses?** Synthetic benchmark, single-instance rate limiter, token stored in the browser, no connectors, free hosting that sleeps.

## Be honest about authorship
Know every part well enough to explain it. If asked how much AI assistance you used, answer truthfully, then show you understand the design decisions above.
