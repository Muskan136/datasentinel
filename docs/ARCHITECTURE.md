# Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Next.js dashboard]
    S[Python SDK / any HTTP client]
  end
  subgraph API[FastAPI service]
    A[Auth, roles, API keys, rate limits]
    I[Ingestion: JSON or CSV]
    P[Profiler]
    C[Checks engine]
    N[Incident manager]
    E[Explainer and Ask-AI, number-verified]
    R[Analytics and overview queries]
  end
  DB[(PostgreSQL)]
  W <--> A
  S --> A
  A --> I --> P --> C --> N
  N --> DB
  N --> H[Webhook alerts]
  N --> E
  R --> DB
  W --> R
```

## Request lifecycle for one batch
1. A client posts records (or a CSV file). The caller is identified by login token or API key, and the role is checked.
2. The **profiler** turns the records into a compact profile: row count, and per column the type, null rate, distinct count, mean, standard deviation, range and, against a fixed reference, a PSI drift value. The raw rows are then discarded.
3. The **checks engine** compares the profile with the recent history. It is made of pure functions with no database access, which is why it can be tested and benchmarked in isolation.
4. Findings become **incidents**. A repeat of an unresolved problem updates the existing incident instead of creating noise. Critical incidents trigger a webhook.
5. After three consecutive clean batches, open incidents close automatically.
6. The dashboard polls cheap summary endpoints; charts read the stored profiles.

## Key decisions
| Decision | Why |
|---|---|
| Store profiles, not rows | Small database, no sensitive data retained |
| Pure-function checks | Deterministic, easy to unit test, easy to benchmark |
| Majority-schema baseline | One bad batch must not become the new normal |
| PSI against a fixed reference | Comparable over time; id-like columns are excluded |
| Explanations verified against evidence | A language model may phrase things, but may not invent numbers |
| Template fallback for explanations | The feature works without any paid API |
| AI that is off when there is no key | Never pretends; the UI says it is disabled |

## Data model
`users` · `datasets` (reference, webhook, baseline marker, clean streak) · `batches` (row count, profile JSON) · `incidents` (check, severity, column, evidence JSON, status, occurrences, auto-resolved flag, explanation) · `api_keys` (hash only).

## Deployment
Vercel (Next.js) and Render (Docker, FastAPI) with Neon PostgreSQL. `docker-compose.yml` runs the whole stack locally. See the README for steps.
