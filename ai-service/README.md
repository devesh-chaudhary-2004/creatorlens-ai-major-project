# AI service

FastAPI service foundation. Create/activate a virtual environment, install the pinned direct dependencies from `requirements.txt`, then run `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000`. Health checks are `/health` and `/health/ready`; interactive API documentation is at `/docs`.

`LLM_*` and `EMBEDDING_*` settings in `.env.example` are reserved placeholders and are not read by this foundation. No AI provider is called in this phase.
