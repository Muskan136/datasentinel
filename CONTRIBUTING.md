# Contributing

Thanks for your interest in DataSentinel. Bug reports, ideas and pull requests are welcome.

## Set up
```bash
git clone https://github.com/Muskan136/datasentinel.git && cd datasentinel
cd backend && python -m venv .venv && source .venv/bin/activate && pip install -r requirements-dev.txt
pytest -q                                   # 42 tests should pass
uvicorn app.main:app --reload               # API on http://localhost:8000/docs
cd ../frontend && npm install && npm run dev   # dashboard on http://localhost:3000
```

## Before opening a pull request
1. Add or update tests for the behaviour you changed (`backend/tests`).
2. Run `pytest -q` and `npm run build`.
3. If you changed an endpoint, run `python backend/gen_api_docs.py` to refresh `docs/API.md`.
4. Keep the "never fake a feature" rule: if something needs a credential that is missing, show that it is off instead of pretending.

## Where things live
See `docs/ARCHITECTURE.md`. New detectors belong in `backend/app/checks.py` as pure functions, with a test in `backend/tests/test_checks.py` and a fault type in `backend/benchmark/generator.py`.

## Commit style
Short, present-tense messages, for example `Add per-column thresholds`.
