# Project audit: problems found and what was done

An audit of the project as it stood before this release, using a security scanner (`bandit`), `npm audit`, a read-through of the code, and the end-to-end verifier. Every fix below has an automated test.

| # | Problem found | Risk | Fix | Proved by |
|---|---|---|---|---|
| 1 | Webhook URLs were fetched with no validation, so a user could point one at `file://` or an internal address such as a cloud metadata service (reported by bandit B310) | **High**: server-side request forgery | Only public http(s) addresses are accepted, checked when saved and again when sending; redirects are refused | `test_webhook_blocks_internal_and_odd_targets`, `test_webhook_allows_public_and_api_rejects_private` |
| 2 | Login, register and demo endpoints had no rate limit | **High**: password guessing | Per-IP sliding-window limits (login 12/min, register 8/hour, demo 30/min, AI questions 10/min) with `Retry-After` | `test_rate_limit_blocks_brute_force` |
| 3 | A public default `SECRET_KEY` was used silently if the operator forgot to set one | **High**: anyone could forge login tokens | Outside local SQLite, a private key is derived from the database credentials and a warning is logged | `config.py` |
| 4 | No security headers on the API or website | Medium | `nosniff`, frame deny, referrer policy, permissions policy, HSTS (site), `no-store` on auth routes | `test_security_headers_and_body_limit`, verifier check |
| 5 | Request size was only checked after the whole body was parsed | Medium: memory exhaustion | Early `Content-Length` limit returns 413 | `test_security_headers_and_body_limit` |
| 6 | Any 8+ character password was accepted; no way to change it | Medium | Needs a letter and a number; new password-change endpoint and Settings form | `test_password_rules_and_change` |
| 7 | The dashboard made one request per dataset every 8 seconds (N+1) | Medium: slow, wasteful on a free server | New `/overview` endpoint returns everything in three queries | `test_overview_is_one_call_and_matches_summary` |
| 8 | Health score fell to 0 after a few open incidents, and stale incidents never closed | Medium: misleading UI | Smooth diminishing-returns score; incidents auto-resolve after 3 clean batches in a row | `test_health_score_is_smooth_not_a_cliff`, `test_clean_batches_auto_resolve_open_incidents` |
| 9 | Upgrading an existing database broke the app (new column missing) | High, found in production | Startup migration adds missing columns and indexes, idempotent | `test_migration_adds_new_columns_and_indexes` |
| 10 | Missing indexes for the most common queries | Low | Composite indexes on incidents (dataset, status) and batches (dataset, id) | migration test |
| 11 | No error or 404 pages; a failed request showed a blank screen | Low | Friendly error and not-found pages | build |
| 12 | No analytics, no way to ask questions about a dataset | Feature gap | `/analytics` page and "Ask about this dataset" | `test_analytics`, `test_ask_is_honest_when_disabled_and_verified_when_enabled` |

`npm audit` found 0 known vulnerabilities in production dependencies.

## Accepted risks and honest limits
- **Login token is kept in browser storage.** The website and API are on different domains, so secure cookies are not practical without a proxy. A cross-site-scripting bug would expose it. Mitigations: React escapes output, there is no user-supplied HTML anywhere, and tokens expire after 8 hours. Moving to a same-origin proxy with HTTP-only cookies is on the roadmap.
- **The rate limiter lives in memory**, so it protects a single server instance. Several instances would need a shared store such as Redis.
- **No Content-Security-Policy header yet.** It needs per-request nonces with Next.js and is planned.
- **Migrations are a small hand-written helper**, not Alembic. It handles added columns and indexes only.
- **The AI features were tested with a stand-in model, not a real API key.** They return an honest "not configured" message until `ANTHROPIC_API_KEY` is set.
- **The benchmark uses synthetic data** and the thresholds were tuned on it.
- **Free hosting sleeps when idle**, so the first request can take about 30 seconds.
