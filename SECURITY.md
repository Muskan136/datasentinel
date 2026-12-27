# Security

## Reporting a problem
Open a private security advisory on GitHub (Security tab) or email the maintainer. Please do not post exploits in public issues.

## What is in place
- Passwords hashed with scrypt and a per-user salt; strength rules; rate-limited login
- Signed tokens (HS256) that expire after 8 hours; API keys are stored only as SHA-256 hashes and shown once
- Role-based access (admin, engineer, viewer) enforced on the server for every route
- The shared demo account cannot create datasets, send real data, create keys or use paid AI features
- Webhooks accept public http(s) addresses only (SSRF guard), no redirects
- Request size limit, security headers, parameterised database queries (SQLAlchemy), CORS limited to the site's own domain
- Only compact statistics are stored per batch, never raw rows

## Operator checklist
1. Set `SECRET_KEY` to a random 32+ character value.
2. Set `CORS_ORIGINS` to your website's address.
3. Keep `ANTHROPIC_API_KEY` and `DATABASE_URL` in the host's secret store, never in the repository.
4. Rotate any credential that has appeared in a chat, screenshot or log.

See `docs/AUDIT.md` for the findings behind this list and the risks that remain.
