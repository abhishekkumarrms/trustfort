# TrustFort website and content system

A public website, an admin panel for everything on it, and the API and media worker behind both.

| Part | Folder | Built with | Runs as |
| --- | --- | --- | --- |
| Website | `src/`, `public/`, `server/` | React 19, Vite, GSAP | Node.js server for the built files (`server/server.mjs`) |
| Admin panel | `admin/` | Next.js 16, Tailwind CSS | Next.js server |
| API | `backend/app/` | Python 3.12, FastAPI, SQLAlchemy | Uvicorn |
| Media worker | `backend/app/worker.py` | Same image as the API, FFmpeg | Background process |
| Starting content | `content/`, `src/assets/`, `media-src/` | JSON, images, video | Read by the seed command and the website build |
| End-to-end tests | `e2e/` | Playwright | |
| AWS templates | `deploy/aws/` | ECS and IAM JSON | |

Content is stored in PostgreSQL and files in S3 (a local folder in development).

## Documentation

- [Architecture](docs/ARCHITECTURE.md): parts, publishing, video processing
- [Deployment on AWS](docs/DEPLOYMENT_AWS.md)
- [Database](docs/DATABASE.md) · [API](docs/API.md) · [Security](docs/SECURITY.md)
- [Maintenance](docs/MAINTENANCE.md) · [Backup and restore](docs/BACKUP_AND_RESTORE.md)
- [Client handover](docs/CLIENT_HANDOVER.md): test results, known limits, what is still needed

## Run it locally

You need Node.js 22.12 or newer, Docker, [uv](https://docs.astral.sh/uv/) and FFmpeg.

```sh
docker compose up -d db

# API, on port 8100
cd backend
uv sync
uv run alembic upgrade head
uv run python -m app.cli seed                # starting content; safe to run again
uv run python -m app.cli create-admin --email you@example.com --name "Your Name"
uv run uvicorn app.main:app --port 8100 --reload --reload-dir app

# Media worker, in a second terminal
cd backend && uv run python -m app.worker

# Admin panel, http://localhost:3100
cd admin && npm ci && npm run dev

# Website, http://localhost:5173
npm ci && npm run dev
```

Or run everything in containers, with the same images as production:

```sh
docker compose --profile app up -d --build
docker compose exec api python -m app.cli create-admin --email you@example.com --name "Your Name"
```

There is no default account. The command above asks for a password of at least 12 characters.

## Settings

No settings are needed locally. Each file lists every value with an explanation:

| File | For |
| --- | --- |
| `.env.example` | Website build and server |
| `admin/.env.example` | Admin panel build |
| `backend/.env.example` | API and worker |

Values starting with `VITE_` or `NEXT_PUBLIC_` are built into files that browsers download. Never put a secret in them.

## Production builds

```sh
npm ci && npm run build && API_URL=https://api.example.com SITE_URL=https://www.example.com npm start
cd admin && npm ci && NEXT_PUBLIC_API_URL=https://api.example.com npm run build
```

Images are described in `server/Dockerfile`, `admin/Dockerfile` and `backend/Dockerfile`.

## Database and storage

`uv run alembic upgrade head` creates or updates the tables. `python -m app.cli seed` fills an empty database with the
website's starting content, and on a later release adds only what is new. Files are kept in `backend/storage` when
`TF_STORAGE=local` and in two S3 buckets when `TF_STORAGE=s3`.

## Video

Uploaded videos are encoded by the worker to H.264 and VP9 in 1080p and 720p, with a poster image. Without a running
worker, uploads stay at "Processing". Two footage sets are built into the website and made by hand:
`npm run encode:hero` (the fallback hero) and `npm run encode:scrub -- <video>` (the About page).

## Checks

```sh
npm run lint && npm test && npm run build                        # website and its server
cd admin && npm run typecheck && npm run lint && npm test
cd backend && uv run ruff check . && uv run pytest -n 6          # needs the database container
cd e2e && npm ci && npm test                                     # needs Google Chrome and FFmpeg
```

The end-to-end tests build their own copies and use their own database (`trustfort_e2e`) and ports (3200, 5200, 8200).
They never touch local content.
