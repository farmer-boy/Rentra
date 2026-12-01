# Deployment Guide

## Production topology

Deploy the static Vite web build to a static host/CDN, NestJS backend to a Node-capable service, and PostgreSQL to a managed PostgreSQL provider. Optional FastAPI AI/ML services are separate deployables. Configure TLS, DNS, backups, monitoring, and CORS origins for the chosen providers.

```mermaid
flowchart LR
 Browser --> CDN[Static web host]
 CDN --> API[HTTPS NestJS service]
 API --> PG[(Managed PostgreSQL)]
 API -. optional private URL .-> AI[Rules AI service]
 API -. optional URL .-> ML[Rent estimator]
```

## Build and release

1. Resolve/review database migration history and take a backup.
2. Set server environment variables in the hosting secret manager; never bake secrets into Vite/mobile bundles.
3. Install with `pnpm install --frozen-lockfile`.
4. Generate Prisma client and run `prisma migrate deploy` against the intended database.
5. Build `pnpm --filter @rentra/backend build` and `pnpm --filter web build`.
6. Start backend with `pnpm --filter @rentra/backend start`; serve web build output with SPA fallback routing.
7. Verify `/api/docs`, API health if configured, CORS, login, database queries, logs, and backup restore process.

## Requirements and risks

Production `DATABASE_URL`/`DIRECT_URL`, `JWT_SECRET`, `FRONTEND_URL`, and `API_PUBLIC_URL` must match the deployment. Configure email, SMS, Cloudinary, Google OAuth, ML, and local AI only if enabled and validated. Payment provider adapters are not available merely because example variables exist. Synthetic ML data must be replaced and validated before fair-rent guidance is used in real decisions.

For account registration codes, login codes, email verification, and password resets, set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and optionally `BREVO_SENDER_NAME` on the backend service. The sender must be verified in Brevo. Rentra sends these messages through Brevo's HTTPS API, not Gmail SMTP. Set `ADMIN_EMAIL` if contact-form messages should also be emailed to an administrator.

## Troubleshooting

- Missing Prisma table: inspect migration status and deploy reviewed migrations; do not reset production.
- Prisma engine lock/`EPERM`: stop processes locking generated files, inspect directory ACL/antivirus, then regenerate/build.
- CORS: allow the exact deployed web origin and credentials policy.
- API unreachable: verify frontend build-time API URL, DNS/TLS, port binding, and service logs.
- OAuth/email/SMS/upload fails: check server-side credentials, callback URLs and provider enablement without printing secrets.
- Local divergent migration history: restore the missing migration from its authoritative source and reconcile history safely before reproducible deployment.
