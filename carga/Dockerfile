FROM python:3.14-slim

COPY --from=ghcr.io/astral-sh/uv:0.12 /uv /bin/uv

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 UV_PROJECT_ENVIRONMENT=/opt/venv

WORKDIR /app/carga
COPY carga/pyproject.toml carga/uv.lock ./
RUN uv sync --locked --no-dev --no-cache

COPY carga/cooperativas ./cooperativas
COPY sql ../sql

ENTRYPOINT ["/opt/venv/bin/python", "-m", "cooperativas"]
