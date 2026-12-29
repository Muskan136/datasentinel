# Deployment (free tiers, about 20 minutes)

| Piece | Service | Setting |
|---|---|---|
| Database | Neon (PostgreSQL) | copy the connection string, change the start to `postgresql+psycopg2://` and end it with `?sslmode=require` |
| API | Render, web service, Docker, root directory `backend` | environment variables below, health check path `/health`, Auto-Deploy **On Commit** |
| Website | Vercel, root directory `frontend` | `NEXT_PUBLIC_API_URL` = your Render address (no slash at the end) |
| Keep awake | UptimeRobot | HTTP monitor on `<api>/health` every 5 minutes |

## Render environment variables
| Name | Value | Required |
|---|---|---|
| `DATABASE_URL` | the Neon string above | yes |
| `SECRET_KEY` | a random value of 32 or more characters | strongly recommended |
| `CORS_ORIGINS` | your Vercel address | the Vercel preview addresses are allowed automatically |
| `FRESHNESS_INTERVAL_SECONDS` | `300` | optional, enables the background freshness check |
| `ANTHROPIC_API_KEY` | your key | optional, turns on AI explanations and "Ask about this dataset" |

## After the first deploy
1. Open `<api>/health`; it should show `{"status":"ok"}`.
2. Register your account on the website; the first real account becomes the admin.
3. On **Datasets**, click **Load demo data**.
4. Run `python backend/verify_all.py <api> --email you --password pass --web <site>` for a full check report.

## Updating
Push to `main`. Vercel and Render redeploy by themselves when Auto-Deploy is on. Database changes of the supported kind (new columns, indexes) are applied at startup.

## Troubleshooting
| Symptom | Cause | Fix |
|---|---|---|
| Page loads, data never appears | API asleep or old version | open `<api>/health`; Render, Manual Deploy, Deploy latest commit |
| "Not Found" in the dashboard | API older than the website | redeploy the API |
| "Failed to fetch" | API waking up or CORS | wait 60 seconds; check `CORS_ORIGINS` |
| Internal Server Error | server bug | Render, Logs, last 15 lines |
