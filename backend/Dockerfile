# The API and the worker use the same image. Build from the repository root:
#   docker build -f backend/Dockerfile -t trustfort-api .
# API:    docker run trustfort-api
# Worker: docker run trustfort-api python -m app.worker
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv
WORKDIR /srv/backend
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never PATH=/srv/backend/.venv/bin:$PATH PYTHONUNBUFFERED=1
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev
RUN useradd --system --uid 10001 trustfort && mkdir storage && chown trustfort storage
COPY --chown=trustfort backend/alembic.ini ./
COPY --chown=trustfort backend/migrations migrations
COPY --chown=trustfort backend/app app
# the starting content, read once by "python -m app.cli seed", and the form definitions
COPY --chown=trustfort content /srv/content
COPY --chown=trustfort src/assets /srv/src/assets
COPY --chown=trustfort media-src /srv/media-src
USER trustfort
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=4s CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health', timeout=3)"]
# connections stay open longer than the load balancer keeps them (300 s), or it would answer 502 now and then
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2", "--timeout-keep-alive", "310"]
