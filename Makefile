.PHONY: test api web verify docs docker
test:    ; cd backend && pytest -q
api:     ; cd backend && uvicorn app.main:app --reload
web:     ; cd frontend && npm run dev
verify:  ; cd backend && python verify_all.py http://localhost:8000 --web http://localhost:3000
docs:    ; cd backend && python gen_api_docs.py && cd .. && python docs/build_pdf.py
docker:  ; docker compose up --build
