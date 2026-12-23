#!/bin/sh
# Starts the API and the worker on a fresh copy of the starting content (made by build.mjs).
set -e
cd "$(dirname "$0")/../../backend"
PYTHONPATH=. uv run python ../e2e/stack/reset.py copy
uv run python -m app.worker &
exec uv run uvicorn app.main:app --host 127.0.0.1 --port 8200
