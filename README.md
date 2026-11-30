# Rentra

Rentra is a Pakistan-focused rental marketplace implemented as a pnpm and Turborepo monorepo. A unified account can hold tenant, landlord and other role capabilities; the web and mobile clients present features according to the account's roles and backend authorization.

## Implemented features

- Public listing discovery, filtering and listing details
- Unified authentication, refresh tokens, email verification and password recovery
- Tenant capabilities: favorites, saved searches, viewings, rental requests and bookings
- Landlord capabilities: property/listing management, availability, incoming requests, bookings and received payments
- Agreements, amendments, termination workflows and deposit-ledger records
- Messaging, conversations, notifications, reviews and trust scores
- Maintenance requests, support tickets, reports and disputes
- Verification submissions and administrator moderation
- Administrator dashboards, users, listings, reports, disputes and audit views
- Local deterministic AI assistance and a separate fair-rent ML estimator

The checked-in ML training data is synthetic placeholder data. Its estimates must not be presented as verified market valuations.

## Technology stack

| Area | Technology |
|---|---|
| Web | React 19, Vite, React Router, TanStack Query, Zustand, Tailwind CSS, Leaflet |
| Mobile | Expo, React Native, React Navigation, TanStack Query, Zustand, Secure Store |
| Backend | NestJS 10, TypeScript, Passport/JWT, Swagger |
| Database | PostgreSQL 16, Prisma 5 |
| Local AI | Python, FastAPI, deterministic local rules |
| Fair-rent ML | Python, FastAPI, pandas, scikit-learn, joblib |
| Monorepo | pnpm 9, Turborepo |

## Repository layout

```text
apps/
  backend/        NestJS REST API
  web/            React web application
  mobile/         Expo/React Native application
  ml-service/     Fair-rent FastAPI service
packages/
  database/       Prisma schema, seed and migrations
  ai-service/     Deterministic FastAPI assistance service
  shared/         Shared workspace package
docker/           PostgreSQL Compose configuration
docs/             Project documentation
wireframe/        Existing design asset
```

## Prerequisites

- Node.js 20 or later
- pnpm 9
- PostgreSQL 16 or Docker Desktop
- Python 3 for optional AI and ML services

## Installation

```powershell
corepack enable
corepack prepare pnpm@9.0.0 --activate
pnpm install --frozen-lockfile
Copy-Item .env.example .env
docker compose -f docker/docker-compose.yml up -d
```

Configure PostgreSQL and secrets in `.env`. Do not reuse example credentials or commit real values.

## Prisma setup

```powershell
pnpm --filter @rentra/backend exec prisma generate --schema ..\..\packages\database\prisma\schema.prisma
pnpm --filter @rentra/backend exec prisma migrate dev --schema ..\..\packages\database\prisma\schema.prisma
```

For a deployed database, review and use `prisma migrate deploy` rather than resetting existing data.

## Run locally

```powershell
# Terminal 1
pnpm --filter @rentra/backend start:dev

# Terminal 2
pnpm --filter web dev

# Optional mobile client
pnpm --filter mobile start

# Optional fair-rent service
pnpm ml:train
pnpm ml:dev
```

Default addresses:

- Web: `http://localhost:5173`
- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- ML service: `http://127.0.0.1:8001`

## Verification status

- Backend test suite: 62 passed, 0 failed
- Backend build: passed
- Web production build: passed
- Mobile TypeScript check: passed
- No dedicated application screenshot gallery was identified

## Documentation

- [Project guide](PROJECT_GUIDE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database reference](docs/DATABASE.md)
- [Entity relationship diagram](docs/ERD.md)
- [API documentation](docs/API_DOCUMENTATION.md)
- [Setup guide](docs/SETUP_GUIDE.md)
- [Environment variables](docs/ENVIRONMENT.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Software requirements specification](docs/SRS.md)
- [Use cases](docs/USE_CASES.md)
- [Sequence diagrams](docs/SEQUENCE_DIAGRAMS.md)
- [User manual](docs/USER_MANUAL.md)
- [Administrator guide](docs/ADMIN_GUIDE.md)
