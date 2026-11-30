# Testing and Verification

## Repository test assets

Backend service tests under `apps/backend/test` include admin, boost, disputes, payments, rent estimate, rental requests, reports, reviews, trust score, and verification service specs. `app.e2e-spec.ts` and `jest-e2e.json` are present. Web has a TypeScript/Vite production build and ESLint scripts; no quantified coverage report is asserted here. Mobile has a TypeScript check and Expo export workflow in its own package/docs. The Python services have their own requirements and should be tested using their installed test/tool configuration.

## Commands (from root)

```powershell
pnpm --filter @rentra/backend test
pnpm --filter @rentra/backend build
pnpm --filter web build
pnpm --filter web lint
pnpm build
```

Inspect `package.json` files before relying on optional scripts; the root `lint`/`build` delegate through Turbo. No test coverage percentage is documented because no measured coverage artifact was verified.

## Results observed during documentation audit

- Backend test suite: **62 passed, 0 failed, 0 skipped**, duration approximately 41.35 seconds.
- Backend build (`pnpm --filter @rentra/backend build`): passed.
- Web build (`pnpm --filter web build`): passed; one bundle-size warning reported the main chunk at approximately 1,090.65 kB.
- Mobile typecheck (`pnpm --filter mobile typecheck`): passed.
- No measured coverage report was found.
- No dedicated Playwright/Cypress browser test suite was identified.
- Database migration status was not re-executed in this verification pass; migration records and PostgreSQL availability must be checked on the target environment.

## Limits

These results describe this workspace at documentation time, not every developer machine or production deployment. Fix workspace permissions/locked processes, then rerun commands and update this report with exact output.
