# Local Setup Guide

## Requirements

- Node.js compatible with the lockfile/toolchain (Node 20+ recommended), pnpm 9
- PostgreSQL reachable through `DATABASE_URL` and `DIRECT_URL`, or Docker Desktop for local PostgreSQL
- Python 3 only for optional Python services

## Install

From repository root:

```powershell
corepack enable
corepack prepare pnpm@9.0.0 --activate
pnpm install --frozen-lockfile
Copy-Item .env.example .env
```

Edit `.env` with private local values; do not commit it. The example file is a template and its sample database values are not production credentials.

## Database and Prisma

Start local PostgreSQL if using the supplied compose file:

```powershell
docker compose -f docker/docker-compose.yml up -d
```

Then:

```powershell
pnpm --filter @rentra/backend exec prisma generate --schema ..\..\packages\database\prisma\schema.prisma
pnpm --filter @rentra/backend exec prisma migrate dev --schema ..\..\packages\database\prisma\schema.prisma
```

For an existing/shared database use `migrate status` first and `migrate deploy` only after reviewing pending migrations. Never use reset on data you need.

## Run applications

Open separate terminals:

```powershell
pnpm --filter @rentra/backend start:dev
pnpm --filter web dev
```

Expected local addresses: web `http://localhost:5173`, API `http://localhost:3000/api`, Swagger `http://localhost:3000/api/docs`. Existing local AI assistance and fair-rent comparison remain independent of this optional recommender model. The personalized recommendation model calls `packages/ai-service` only when `RENTRA_AI_SERVICE_URL` and `RENTRA_AI_INTERNAL_TOKEN` are configured; otherwise recommendations use the existing rule-based ranker. The standalone `apps/ml-service` fair-rent demo is not used for recommendation ranking.

## Verified build checks

The inspected repository verified successfully with:

```powershell
pnpm --filter @rentra/backend test
pnpm --filter @rentra/backend build
pnpm --filter web build
pnpm --filter mobile typecheck
```

See [TESTING.md](TESTING.md) for exact results and limitations.
# Optional recommendation ML service

The recommendation ML endpoints are part of the existing FastAPI service in `packages/ai-service`; start it from that directory after installing `requirements.txt`:

```powershell
cd packages/ai-service
python -m pip install -r requirements.txt
$env:RENTRA_AI_INTERNAL_TOKEN = "<same-private-token-configured-for-backend>"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Set `RENTRA_AI_SERVICE_URL=http://127.0.0.1:8001` and the matching private token in the backend environment. Recommendation ranking remains rule-based until an administrator trains a model from enough real recommendation exposures and later user feedback.
