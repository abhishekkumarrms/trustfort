#!/bin/sh
# Fills a new database with the starting content and one Super Admin.
set -e
cd "$(dirname "$0")/../../backend"
PYTHONPATH=. uv run python ../e2e/stack/reset.py base
uv run alembic upgrade head
uv run python -m app.cli seed
uv run python -m app.cli create-admin --email owner@example.com --name Owner
