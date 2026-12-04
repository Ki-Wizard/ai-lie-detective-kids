FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.10.6 /uv /usr/local/bin/uv

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project --no-cache
COPY app/*.py ./app/
COPY data/rounds.json data/rounds.low.json data/rounds.sample.json data/source.txt ./data/

ENV SESSIONS_DB=/data/sessions.sqlite3
CMD ["sh", "-c", "exec /app/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-8000}\""]
