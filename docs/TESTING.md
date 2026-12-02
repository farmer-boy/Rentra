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

## Results observed during local verification

Verified on **2026-12-02** in the current workspace:

- Backend test suite: **78 passed, 0 failed, 0 skipped**. These unit/API tests use controlled fixtures and do not exercise the production database.
- Backend TypeScript check (`tsc -p tsconfig.build.json --noEmit`): passed.
- Web TypeScript project check and production bundle: passed. Route-level code splitting produced a main JavaScript chunk of approximately **408.45 kB** (**127.24 kB gzipped**); large dashboard screens and Leaflet load in separate chunks.
- ESLint: all **223 backend TypeScript files** and the web source passed after formatting and a hook-dependency fix.
- Python recommendation-model unit tests: **3 passed**.
- Local recommendation-model training: **TRAINED**, using **1,401 labeled recommendation-exposure examples** from **10 distinct tenant accounts** across **543 recommendation batches** (1,138 training examples; 263 chronologically held-out evaluation examples). Held-out ROC AUC was **0.9211**, average precision **0.9364**, Precision@5 **0.3777**, Recall@5 **1.0000**, and nDCG@5 **0.6265**. The rule-based baseline had the same Precision@5/Recall@5 and nDCG@5 **0.5959**. These are local offline ranking metrics for this dataset, not a general accuracy guarantee.
- An authenticated tenant recommendation smoke check returned `ML_LOGISTIC_REGRESSION`, `personalized: true`, and three properties. The trained artifact is git-ignored, so it remains local until trained/persisted in the target environment.
- Prisma schema validation passed; the configured local database reported **58 migrations found and no pending migrations**.
- No measured coverage report was found.
- No dedicated Playwright/Cypress browser test suite or production environment was verified in this pass.

## Limits

These results describe this local workspace, not every developer machine or the production deployment. External email, OAuth, map tile/geocoding availability, and deployed database behavior were not verified end to end in this pass.
