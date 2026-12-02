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
- Local explainable assistant tools, activity-based recommendations, and rent comparisons drawn from published Rentra listings

Rentra does not send assistant or recommendation data to a hosted AI provider or use a generative language model. Its assistant uses private parsing and explainable rules/templates. Personalized recommendations use a separately trained scikit-learn ranking model in `packages/ai-service` when an eligible model artifact exists, and fall back to the explainable NestJS ranker otherwise. The separate `apps/ml-service` is an experimental rent-estimation demo trained on synthetic placeholder data; it is not used by active Rentra rent guidance and must not be presented as a verified market valuation.

## Rentra's product distinction

Rentra connects property discovery to the rental relationship after a listing is found: property-evidence moderation, scheduled viewings, rental requests and agreements, recorded deposit events, agreement-based reviews, and trust information. Its assistant is private and explainable; price guidance discloses the number and scope of Rentra listings behind the comparison. This is the implemented product direction, not a claim that every workflow is fully automated or that Rentra replaces legal or financial services.

## Technology stack

| Area            | Technology                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------- |
| Web             | React 19, Vite, React Router, TanStack Query, Zustand, Tailwind CSS, Leaflet                |
| Mobile          | Expo, React Native, React Navigation, TanStack Query, Zustand, Secure Store                 |
| Backend         | NestJS 10, TypeScript, Passport/JWT, Swagger                                                |
| Database        | PostgreSQL 16, Prisma 5                                                                     |
| Local assistant | NestJS rules, templates, user-approved request fields, PostgreSQL listing aggregates        |
| Recommendations | Python FastAPI, scikit-learn logistic regression over anonymized numeric recommendation features; rule-based fallback |
| Rent demo       | Separate experimental FastAPI/scikit-learn regressor with synthetic placeholder data only |
| Monorepo        | pnpm 9, Turborepo                                                                           |

## Repository layout

```text
apps/
  backend/        NestJS REST API
  web/            React web application
  mobile/         Expo/React Native application
  ml-service/     Experimental rent-estimation model demo (synthetic data)
packages/
  database/       Prisma schema, seed and migrations
  ai-service/     FastAPI recommendation-ranking model and local rules tools
  shared/         Shared workspace package
docker/           PostgreSQL Compose configuration
docs/             Project documentation
wireframe/        Existing design asset
```

## Prerequisites

- Node.js 20 or later
- pnpm 9
- PostgreSQL 16 or Docker Desktop
- Python 3 for optional personalized ML ranking and the standalone rent-estimation demo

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

# Optional experimental ML demo (synthetic data, not production valuation)
pnpm ml:train
pnpm ml:dev
```

Default addresses:

- Web: `http://localhost:5173`
- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- ML service: `http://127.0.0.1:8001`

## Verification status

Local checks run on 2026-12-02: the backend test suite passed (78/78), backend TypeScript checking passed, web TypeScript checking and production bundling passed, changed backend TypeScript files passed ESLint, web source passed ESLint, and the Python recommendation-model tests passed (3/3). Prisma schema validation passed and the configured local database reported no pending migrations. Route-level loading reduced the main JavaScript chunk to approximately 408 kB (127 kB gzipped). No dedicated browser end-to-end suite or production environment was verified in this pass.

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
