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

Expected local addresses: web `http://localhost:5173`, API `http://localhost:3000/api`, Swagger `http://localhost:3000/api/docs`. Optional ML service: `pnpm ml:dev` (port 8001). Optional local AI service dependencies and actual start command are in `packages/ai-service/requirements.txt` and its FastAPI application; configure backend URL only after confirming the service module's supported configuration.

## Verified build checks

The inspected repository verified successfully with:

```powershell
pnpm --filter @rentra/backend test
pnpm --filter @rentra/backend build
pnpm --filter web build
pnpm --filter mobile typecheck
```

See [TESTING.md](TESTING.md) for exact results and limitations.
