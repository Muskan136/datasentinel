# Product overview

## The problem
Teams depend on data that arrives on a schedule: sales exports, event logs, partner feeds, model inputs. When that data silently changes (a column empties, units switch, a feed stops) nothing crashes. Dashboards and models just become wrong, and people discover it days later from a confused customer.

## The product
DataSentinel watches every batch of data **as it arrives**, compares it with recent history, and raises an incident the moment something looks wrong. Each incident names the column, shows the measured evidence, affects a health score, alerts the team, and gets a plain-language explanation whose numbers are verified against the evidence.

## Who it is for
| Person | What they want | How DataSentinel helps |
|---|---|---|
| Data engineer | Know a pipeline broke before stakeholders do | Instant incidents with evidence, webhook alerts |
| ML engineer | Catch input drift before accuracy decays | Per-feature drift (PSI), combined anomaly check |
| Analyst | Trust the dashboard numbers | Health score and incident history per dataset |
| Team lead | See reliability over time | Analytics: incidents per day, time to resolve, worst columns |

## How people use it
1. Create a dataset, then send each new batch from a pipeline (Python SDK, API key, or CSV upload).
2. The first batch becomes the reference; the next few build the baseline.
3. From then on every batch is checked in milliseconds. Problems appear on the dashboard and in Slack.
4. People acknowledge, explain and resolve incidents. If the data recovers by itself, incidents close automatically.

## What it deliberately does not do (yet)
- It does not connect to databases or cloud storage on its own; data is pushed to it.
- It does not model seasonality (for example a quiet night versus a busy afternoon); such patterns can raise legitimate-looking volume incidents. See the real-data example in `examples/`.
- It is one server instance with a small in-memory rate limiter, not a multi-tenant platform.

## How it compares (honestly)
Established tools exist and are far more complete: **Great Expectations** and **Soda** focus on rule-based data-quality tests you write yourself; **Evidently** is an open-source library for ML and data drift reports; **Monte Carlo** is a commercial data-observability platform. DataSentinel is a much smaller project that combines automatic baselines, an incident workflow and verified explanations in one deployable app. Its value here is as a demonstration of building and operating such a system end to end, not as a replacement for those products.
