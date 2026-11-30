# Rentra Architecture

## System context

Rentra is a pnpm/Turborepo monorepo. The browser client is React/Vite, the native client is Expo/React Native, the HTTP API is NestJS, and PostgreSQL is accessed through Prisma. Two optional Python FastAPI services provide deterministic local assistance and a fair-rent estimator.

```mermaid
flowchart LR
  Tenant[Unified account: tenant capability] --> Web[React 19 + Vite]
  Landlord[Same account: landlord capability] --> Web
  Admin[Administrator role] --> Web
  Web -->|HTTPS/JSON, JWT| API[NestJS REST API /api]
  Mobile[Expo React Native - partial parity] -->|HTTPS/JSON, JWT| API
  API --> Prisma[Prisma Client]
  Prisma --> DB[(PostgreSQL)]
  API -->|internal HTTP when configured| AI[FastAPI local rules]
  API -->|HTTP ML_SERVICE_URL| ML[FastAPI + scikit-learn]
```

## Frontend

`apps/web` contains route/page components, shared UI, API clients, auth state and route protection. React Query handles asynchronous server data; Axios applies the `/api` base URL and refresh-token behavior. The web project uses React Router, Zustand, Tailwind, Leaflet, and Lucide icons. `apps/mobile` is an Expo client with React Navigation, React Query, Axios, Zustand and Secure Store; it is a partial native port, not feature parity.

## API and security boundaries

`apps/backend/src/main.ts` mounts controllers under `/api`, enables credentialed CORS for local development, configures global DTO validation/transformation, and publishes Swagger at `/api/docs`. Feature controllers delegate to services; services enforce business rules and use Prisma. JWT guards identify the current unified user, and role guards/decorators restrict administrator or other role-specific operations. Prisma module owns database connectivity.

## Data architecture

`packages/database/prisma/schema.prisma` is the authoritative data model. Migrations are ordered SQL under `packages/database/prisma/migrations`. The current datasource is PostgreSQL. Relations, unique constraints, indexes, enum types, and database checks are declared in Prisma and migration SQL. See [DATABASE.md](DATABASE.md) and [ERD.md](ERD.md).

## AI services

`packages/ai-service/app/main.py` is local deterministic rules/templates, not a generative LLM; it performs text parsing, heuristic classification, and summaries from supplied fields. It does not call an external AI provider or inspect image pixels. `apps/ml-service` is a separate sklearn regression API; its checked-in seed data is synthetic placeholder data and is not reliable market evidence. Availability/configuration is deployment-dependent.

## Request lifecycle

1. Client sends JSON to `/api/<controller route>`; protected operations include a bearer access token.
2. NestJS global validation transforms/validates DTOs.
3. Guards establish user identity and role permissions.
4. Controller calls a module service; service validates ownership and state transitions.
5. Prisma reads/writes PostgreSQL; selected flows write audit events and/or notifications.
6. API returns JSON; clients update/refetch cached data.

## Deployment boundaries

Web and API can be deployed separately. PostgreSQL must be reachable from API, and browser API URL/CORS origins must agree. Secrets belong only in server environment. External email, SMS, Cloudinary, Google OAuth, payment adapters, and ML/AI services require configuration and are not assumed active by the source tree alone.
