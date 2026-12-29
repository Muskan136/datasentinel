# API reference

Generated from the running application by `backend/gen_api_docs.py`. Interactive docs with try-it-out: `/docs` on the API server.

Authentication: send `Authorization: Bearer <token>`, where the token is a login JWT or an API key starting with `ds_` (Settings page).

| Method | Path | Who can call it | What it does |
|---|---|---|---|
| `GET` | `/activity` | any signed-in user | Newest events across all datasets (new incidents and arriving batches) for the live feed. |
| `POST` | `/admin/seed-demo` | admin only | Admin: load the sample orders-demo dataset |
| `GET` | `/ai/status` | any signed-in user | Whether AI answers are enabled on this server |
| `GET` | `/analytics` | any signed-in user | Incident counts by check and day, time to resolve, most affected columns |
| `GET` | `/api-keys` | any signed-in user | List your API keys (never the secrets) |
| `POST` | `/api-keys` | any signed-in user | Create an API key (shown once) |
| `DELETE` | `/api-keys/{key_id}` | any signed-in user | Revoke an API key |
| `POST` | `/auth/demo` | public | One-click public demo session (read-mostly engineer account, rate limited) |
| `POST` | `/auth/login` | public | Exchange email and password for a token (rate limited) |
| `GET` | `/auth/me` | any signed-in user | Who am I (email and role) |
| `POST` | `/auth/password` | any signed-in user | Change your own password |
| `POST` | `/auth/register` | public | Create an account (first real account becomes admin; password needs 8+ chars with a letter and number) |
| `GET` | `/datasets` | any signed-in user | List datasets |
| `POST` | `/datasets` | admin/engineer only | Create a dataset to monitor |
| `DELETE` | `/datasets/{dataset_id}` | admin only | Delete a dataset and its incidents |
| `PATCH` | `/datasets/{dataset_id}` | admin/engineer only | Update a dataset's alert webhook (public addresses only) |
| `POST` | `/datasets/{dataset_id}/ask` | any signed-in user | Ask a plain-English question about a dataset (needs ANTHROPIC_API_KEY; numbers are verified) |
| `GET` | `/datasets/{dataset_id}/batches` | any signed-in user | Recent batches with their stored statistical profiles |
| `POST` | `/datasets/{dataset_id}/batches` | admin/engineer only | Send a batch of records (JSON). Checked immediately; returns any new incidents |
| `POST` | `/datasets/{dataset_id}/check-freshness` | admin/engineer only | Run the freshness check now |
| `POST` | `/datasets/{dataset_id}/reset-baseline` | admin/engineer only | Accept current data as the new normal and resolve open incidents |
| `POST` | `/datasets/{dataset_id}/simulate` | admin/engineer only | Demo only: send one healthy or faulty batch to the orders-demo dataset |
| `GET` | `/datasets/{dataset_id}/summary` | any signed-in user | Health score, open incidents and chart time series for one dataset |
| `POST` | `/datasets/{dataset_id}/test-alert` | admin/engineer only | Send a test message to the dataset's webhook |
| `POST` | `/datasets/{dataset_id}/upload` | admin/engineer only | Send a CSV file as one batch |
| `GET` | `/export/incidents.csv` | any signed-in user | Download incidents as CSV |
| `GET` | `/health` | public | Liveness check used by uptime monitors |
| `GET` | `/incidents` | any signed-in user | List incidents, filter by status or dataset |
| `PATCH` | `/incidents/{incident_id}` | admin/engineer only | Acknowledge or resolve an incident |
| `POST` | `/incidents/{incident_id}/explain` | admin/engineer only | Generate an evidence-verified explanation |
| `GET` | `/overview` | any signed-in user | All datasets with health, open incidents and last data time in one call |
| `GET` | `/users` | admin only | List all users |
| `PATCH` | `/users/{user_id}/role` | admin only | Change a user's role (admin, engineer, viewer) |

33 endpoints. Errors use standard HTTP codes: 401 not signed in, 403 role not allowed, 404 not found, 409 conflict, 413 too large, 422 invalid input, 429 rate limited, 503 AI not configured.
