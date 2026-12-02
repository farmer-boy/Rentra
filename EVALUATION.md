# Rentra FYP Evaluation and Viva Preparation

This document is a source-grounded study guide for presenting and defending Rentra. Describe the repository implementation accurately; do not claim features, data, integrations, or evaluation results that have not been verified.

## 1. Short project introduction

> Rentra is a Pakistan-focused rental marketplace prototype. It supports property discovery and connects it with rental workflows such as viewing requests, rental applications, agreements, communication, verification, and tenancy support. The system has a React web application, a partial React Native mobile application, a NestJS REST API, and a PostgreSQL database managed through Prisma. Recommendations use explainable rules by default, with an optional feedback-trained ranking model. Rent guidance compares published Rentra listings and is not an independent market valuation.

In simple terms: Rentra aims to bring the rental journey after finding a property into one organized platform, rather than only showing property listings.

## 2. Problem and purpose

The project addresses a rental-process problem hypothesis: property discovery, landlord coordination, viewings, applications, agreements, deposit records, and maintenance/support can be spread across listing sites, calls, messages, and documents. Rentra aims to organize these selected workflows in one place for tenants, landlords, and administrators.

Do not invent survey results, interview counts, or market statistics. If asked whether the problem was validated by formal user research, only report evidence you actually collected. A defensible answer, if no formal study was done, is:

> This prototype addresses a problem identified during requirements planning. The next step is to validate the priority and usability of each workflow through tenant and landlord interviews and a pilot study.

## 3. Difference from Zameen.com

Position this as a difference in project scope, not as a claim that Zameen lacks particular features:

- Zameen is an established property discovery and listing platform and a useful benchmark.
- Rentra's implemented FYP direction connects property discovery with selected post-discovery rental workflows: viewing and rental requests, bookings, agreements and amendments, deposit-ledger records, messages, maintenance, disputes, reviews/trust, and administrator review.
- Rentra also demonstrates explainable recommendation reasons and rent comparisons that disclose their sample limitations.
- Rentra does not claim Zameen has no comparable capability, nor that Rentra has comparable inventory, reach, market coverage, or production maturity.

Suggested answer:

> I am not claiming that Zameen lacks these features. The distinction I am presenting is Rentra's implementation focus: connecting property discovery with rental lifecycle workflows in one academic prototype.

## 4. Architecture and request flow

The main request path is:

1. A tenant, landlord, guest, or administrator uses the web or mobile client.
2. The client sends JSON requests to the NestJS API under `/api`.
3. DTO validation checks and transforms input; JWT and role guards protect applicable routes.
4. Controllers pass requests to feature services.
5. Services enforce business rules and use Prisma to read or write PostgreSQL.
6. The API returns JSON; the clients display it and refresh cached server data.

The backend publishes Swagger documentation at `/api/docs` when running.

## 5. Technology stack

- **Web:** React 19, Vite, TypeScript, React Router, TanStack Query, Zustand, Axios, Tailwind CSS, Leaflet, and Lucide icons.
- **Mobile:** Expo, React Native, TypeScript, React Navigation, TanStack Query, Zustand, Secure Store, and native maps. The mobile app is a partial companion; it is not feature parity with the web client.
- **Backend:** NestJS 10, TypeScript, REST APIs, Passport/JWT, DTO validation, and Swagger.
- **Database:** PostgreSQL with Prisma ORM, schema, and SQL migrations.
- **Monorepo/tooling:** pnpm workspaces, Turborepo, TypeScript, ESLint, and Docker Compose for local PostgreSQL.
- **Optional Python services:** FastAPI and scikit-learn components. Python is not required for the active NestJS assistant and Rentra-listing rent comparison.
- **Optional integrations:** image upload/storage and email delivery are configuration-dependent. Location search and map tiles use external services/network access.

Good explanation for these choices:

> React supports reusable web interfaces, NestJS provides a modular API, and TypeScript keeps the main client/server code strongly typed. PostgreSQL and Prisma fit the relational workflows between users, listings, requests, bookings, and agreements.

## 6. Main modules and user workflows

The backend is organized into feature modules, including:

- Authentication, users, and profiles.
- Properties, listings, locations, and saved searches.
- Favorites and recommendations.
- Rental requests, bookings, viewings, and availability.
- Agreements, amendments/termination workflows, and deposit-ledger records.
- Payments and boost orders.
- Messages, conversations, and notifications.
- Verification, reviews, and trust scores.
- Reports, disputes, support, and maintenance.
- Administration and audit-related functionality.

### Typical rental journey

1. A landlord-capable account creates or edits property and listing details.
2. Verification evidence can be submitted for administrator review.
3. A guest or tenant-capable user searches published listings and opens details.
4. The tenant may favorite a listing, save a search, request a viewing, make a rental request, or book where eligible.
5. The landlord reviews the incoming request and responds.
6. The parties use the agreement workflow and applicable tenancy tools.
7. Messaging, maintenance, support, disputes, reviews, and payment/deposit records are used when their record state and permissions allow.

Rentra uses one account identity. An account can hold tenant and landlord capabilities; administrator access is privileged. UI visibility is not the security boundary—the backend must enforce authorization.

## 7. Database and data model

The PostgreSQL/Prisma schema models users and roles, properties/listings, location, verification, searches, recommendation exposures/feedback, favorites, bookings, rental requests, agreements, payments, deposit-ledger entries, messages, notifications, reviews/trust, maintenance, support, reports/disputes, and moderation/admin records.

The current `packages/database/prisma/schema.prisma` contains **62 model declarations**. The project guide says 59, so reconcile that documentation before quoting a model count in the evaluation.

Prisma provides typed database access; schema constraints, relations, indexes, and migrations support data integrity and repeatable schema changes. The migration history should be checked against the target database before deployment.

## 8. Assistant, recommendations, and rent estimation

Be precise when using the word “AI.” Rentra has multiple distinct features; they are not one generative-AI system.

### Active local assistant

The active NestJS assistant uses local rules, templates, and Rentra data for tools such as:

- Parsing explicit search details into filters.
- Drafting listing copy from landlord-provided facts.
- Checking listing completeness and raising review flags.
- Summarizing agreement fields in plain language.
- Drafting a message reply.
- Categorizing maintenance reports and suggesting a priority.
- Summarizing review ratings/tags.
- Providing an administrator review checklist.

These are not calls to a hosted generative LLM. They do not establish fraud, provide legal advice, diagnose safety incidents, or inspect image pixels. Human review remains necessary.

### Personalized recommendations

- The default ranking is a deterministic, explainable weighted rule-based recommender.
- Signals include explicit query preferences and available user activity such as search history, favorites, views, bookings, and interested/not-interested feedback.
- Results can include reasons explaining matches.
- When configured and active, an optional Logistic Regression model in the FastAPI service can re-rank candidate listings. The NestJS rules remain the fallback when the model/service is not configured, unavailable, or inactive.
- Recommendation exposures and later interactions can support evaluation and training. A model being present in source code does not prove that a trained model is active in a particular environment.

The optional model uses `StandardScaler + balanced LogisticRegression` over numeric recommendation features. Training has minimum-data safeguards: at least 100 labelled examples, 10 unique users, 25 positive and 25 negative examples, and 10 recommendation batches. It uses a chronological batch holdout for evaluation. Explicit interested/favorite and not-interested signals provide relevance labels; clicks may be used as weaker training signals, but unclicked listings are not automatically treated as negative. The implementation does not claim a guaranteed accuracy score.

### Fair-rent guidance

The active estimate compares a target listing with currently published, available Rentra listings for the city and, when selected, property type. It progressively applies area, bedroom, bathroom, furnishing, and size filters when enough comparables remain.

- At least three comparables are required; otherwise the service omits the estimate.
- The point estimate is the median rent.
- The displayed range uses the sample's 25th and 75th percentiles.
- With a listed rent, the badge is `Overpriced` when it is more than 15% above the median, `Good deal` when more than 10% below, and `Fair` otherwise.
- This is a comparison of Rentra asking listings, not completed transactions, an independent appraisal, or a representation of the whole local market.

### Separate synthetic-data rent ML demo

`apps/ml-service` is a standalone Gradient Boosting rent-prediction demonstration trained on synthetic Lahore placeholder data. It is not used by active rent guidance and must not be presented as a verified market model.

### Older Python assistant endpoints

`packages/ai-service` contains a FastAPI application. Its older `/assist/*` rules endpoints are not the active NestJS assistant routes; its recommendation-model router is the optional model service described above. Keep those roles distinct.

## 9. Security and privacy talking points

- Passwords are hashed with bcrypt; verification codes are hashed where stored.
- Protected routes use JWT identity and applicable role guards.
- Refresh tokens are opaque, stored as hashes, rotated on refresh, and revocable.
- DTO validation and service-level ownership/state checks complement authorization.
- Verification evidence is part of review workflows; do not describe the system as automatically verifying official identity or property records.
- The optional recommendation model receives numeric feature vectors through an internal authenticated service path; do not claim that every data flow or deployment has been independently security-audited.
- Keep secrets in private environment configuration. Never include secret values in slides, screenshots, source code, or the evaluation document.

## 10. Payments: important limitation

Payment entities and provider-facing service interfaces exist, but the current payments module registers an empty provider-adapter list. Therefore:

- Do not claim that Rentra currently processes real-money payments.
- Describe payment records and provider integration points as modeled, with a real provider integration still required.
- A deposit-ledger entry records/acknowledges an event; it is not itself a transfer of money.

Suggested answer:

> Payment records and the provider adapter contract are modeled, but a real payment provider is not currently registered. I therefore do not claim live checkout or money movement.

## 11. Testing and verification

The repository's verification notes dated 2026-12-02 report:

- Backend test suite: 78 passed, 0 failed, 0 skipped.
- Backend TypeScript check/build: passed.
- Web TypeScript check and production build: passed.
- Web ESLint and changed backend-file ESLint: passed.
- Python recommendation-model tests: 3 passed.
- Prisma schema validation passed; the notes report no pending migrations in the configured local database.

Be clear about the scope: these are local workspace results, not proof of production readiness. The notes do not claim a measured coverage percentage, a dedicated browser E2E suite, or production-environment verification. External integrations and real payment processing were not verified end to end.

Useful commands from the repository root:

```powershell
pnpm --filter @rentra/backend test
pnpm --filter @rentra/backend build
pnpm --filter web build
pnpm --filter web lint
pnpm --filter mobile typecheck
```

## 12. Limitations and future work

1. Collect and validate consented local rental data, ideally including completed transactions, before making stronger market-pricing claims.
2. Run usability testing with tenants and landlords and report actual participant counts/results.
3. Evaluate recommendations on real, consented interactions and report measured metrics rather than assuming the optional model is active.
4. Integrate and test a real payment provider before claiming checkout or money transfer.
5. Expand mobile coverage and test important flows on real devices.
6. Add/verify browser end-to-end testing and complete a security review before production claims.
7. Reconcile documentation inconsistencies, including the database model count.

## 13. Likely examiner questions and suggested answers

### Why did you build Rentra?

> Rental discovery and the later rental relationship can be fragmented across separate channels. Rentra is a prototype for organizing discovery and selected tenant-landlord workflows in one platform.

### What is the main contribution?

> The main contribution is an integrated rental-lifecycle prototype with role-based workflows, a relational data model, and transparent local recommendation and price-comparison features.

### How is it different from Zameen?

> I am not claiming that Zameen lacks particular features or that Rentra has comparable scale. Rentra's FYP focus is connecting property discovery with post-discovery rental workflows such as requests, agreements, deposit records, and tenancy support.

### Is this genuine AI?

> The active assistant tools are deterministic rules and templates, not a generative LLM. The personalized recommender has an explainable rule-based fallback and an optional Logistic Regression model that is only active when the service and a trained model are configured.

### How do recommendations work?

> The rule-based system scores candidate listings using explicit search preferences and available activity signals, then returns match reasons. Optional model ranking uses feedback-derived training data and is evaluated separately; it is not an accuracy guarantee.

### How do you calculate fair rent?

> We compare against a disclosed sample of current published Rentra listings, use the median and the 25th–75th percentile range, and require at least three comparables. It is a platform-sample comparison, not a market-wide valuation.

### Why PostgreSQL and Prisma?

> The domain has related entities and stateful workflows. PostgreSQL provides relational integrity, and Prisma gives the TypeScript backend typed access to the schema and migrations.

### How do you protect endpoints?

> JWT guards establish identity, role guards protect role-specific operations, DTOs validate input, and services check ownership and workflow state. Passwords and stored refresh tokens are not stored as plain text.

### Does the application process payments?

> Not currently as a live money-transfer service. Payment records and adapter interfaces exist, but no provider adapter is registered in the current module.

### What are the main limitations?

> The rent estimate is limited by the quantity and quality of Rentra listings; the standalone rent ML demo uses synthetic data; mobile parity is partial; and live payment processing and production integration testing are not established.

### What would you do next?

> Validate the workflows with users, collect reliable local rental data, measure recommendation quality, integrate a payment provider, improve mobile coverage, and run browser and security testing before production deployment.

## 14. Suggested demo order

1. Browse and filter listings as a guest.
2. Open a listing and show its details and location.
3. Sign in as a tenant and show a favorite, saved search, viewing, or rental request.
4. Show the landlord-side request/availability or agreement workflow.
5. Show the administrator verification/moderation queue.
6. Demonstrate rent guidance and explain its sample size and limitations.
7. Show recommendation reasons and clarify rule-based fallback versus optional model ranking.
8. Explain payment records and the absence of a registered live provider adapter.

## 15. Source references

- [Project README](./README.md)
- [Project guide](./PROJECT_GUIDE.md)
- [Software requirements specification](./docs/SRS.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Database reference](./docs/DATABASE.md)
- [API documentation](./docs/API_DOCUMENTATION.md)
- [Testing notes](./docs/TESTING.md)
- [Use cases](./docs/USE_CASES.md)
- [Recommendation ranking service](./apps/backend/src/modules/recommendations/recommendations.service.ts)
- [Recommendation ML service](./apps/backend/src/modules/recommendations/recommendation-ml.service.ts)
- [Python recommendation model](./packages/ai-service/app/recommendation_model.py)
- [Local assistant service](./apps/backend/src/modules/recommendations/ai.service.ts)
- [Rent estimate service](./apps/backend/src/modules/rent-estimate/rent-estimate.service.ts)
- [Payment module](./apps/backend/src/modules/payments/payments.module.ts)
