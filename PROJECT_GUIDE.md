# Rentra - Complete Project Guide

## 1. Project purpose

Rentra is a Pakistan-focused rental marketplace implemented as a monorepo. It combines public property discovery with account-specific rental workflows, verification, communication, safety, payment records and administration.

The implementation consists of:

- React 19 web application in `apps/web`
- Expo/React Native mobile application in `apps/mobile`
- NestJS REST API in `apps/backend`
- PostgreSQL database managed through Prisma in `packages/database`
- Local rules/template assistant and Rentra-listing comparisons in the NestJS API
- Personalized scikit-learn recommendation ranking in `packages/ai-service`, activated only after real interaction data meets training and evaluation thresholds; NestJS rule-based fallback remains available
- Optional standalone rent-estimation demo in `apps/ml-service` (synthetic data; not used by active rent guidance)

## 2. Unified account model

Rentra has one `User` entity with a `roles` array. A user can hold tenant, landlord and other role values in the same account. The web application exposes tenant and landlord workspace routes for an authenticated account when the corresponding capability is present.

This documentation does not describe separate tenant or landlord login accounts. An administrator is represented by the `ADMIN` role.

## 3. Repository structure

```text
Rentra/
├── apps/backend/       NestJS API
├── apps/web/           React/Vite web client
├── apps/mobile/        Expo/React Native client
├── apps/ml-service/    FastAPI fair-rent model
├── packages/database/  Prisma schema, migrations and seed
├── packages/ai-service/Legacy standalone FastAPI rules demo (not used by active API)
├── packages/shared/    Shared workspace package
├── docker/             PostgreSQL Compose setup
├── docs/               Technical and FYP documentation
└── wireframe/          Existing design asset
```

## 4. System modules

| Module                       | Responsibility                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| Authentication               | Registration, verification codes, login, refresh/logout, email verification and password recovery |
| Users                        | Profiles, landlord profile and account operations                                                 |
| Listings and properties      | Listing/property CRUD, search, media, amenities, availability and location data                   |
| Rental requests and bookings | Tenant applications and landlord/booking decisions                                                |
| Viewings                     | Viewing appointment creation and response                                                         |
| Agreements                   | Agreement state, presence, amendments and termination                                             |
| Payments                     | Payment records, receipts, refunds and provider callback endpoints                                |
| Deposit ledger               | Deposit receipt, return and deduction records                                                     |
| Favorites/saved searches     | Saved listings and reusable searches                                                              |
| Messages/notifications       | Conversations, message operations and in-app notifications                                        |
| Reviews/trust                | Review eligibility, submission, summaries and trust-score records                                 |
| Verification                 | User/host/property submissions and admin decisions                                                |
| Reports/disputes             | Report queues and dispute lifecycle                                                               |
| Support/maintenance          | Support ticket threads and maintenance requests                                                   |
| Recommendations/AI           | Listing recommendations and local assistant operations                                            |
| Boost                        | Listing promotion catalog and orders                                                              |
| Admin                        | User, listing, data, moderation and dashboard operations                                          |

## 5. Web application

The web application uses React Router, Axios, React Query and Zustand. Public routes include home, listings, listing details, comparison and authentication. The dashboard route contains tenant and landlord capability pages, while `/admin` contains administrator pages.

The web app includes browsing, favorites, saved searches, viewings, requests, bookings, agreements, payments, messages, notifications, support, disputes, maintenance, reviews, trust data, verification, reporting and local AI tools. The route layer does not replace backend authorization.

## 6. Mobile application

The Expo application is a partial companion to the web client. It includes authentication, public discovery, workspace resources, landlord operations, agreements, maintenance, messages, notifications, viewings, reviews, support, disputes and limited administrator screens. It is not represented as feature parity with the web application.

## 7. Backend architecture

The backend exposes REST controllers under `/api`. NestJS global validation transforms DTO payloads, JWT guards establish identity, role guards restrict role-specific operations, services apply business rules and Prisma persists data.

Swagger is available at `/api/docs` for a running backend. Source controllers remain the authoritative route inventory.

## 8. Database

Prisma uses PostgreSQL and the schema in `packages/database/prisma/schema.prisma`. The schema contains 59 models, including identity, properties, listings, bookings, agreements, payments, trust, communication, support, verification and moderation entities.

Migration SQL is stored in `packages/database/prisma/migrations`. The schema and migration history must be reconciled before a reproducible production deployment.

## 9. AI and data-assisted features

The active assistant endpoints are implemented in the NestJS backend (`apps/backend/src/modules/recommendations/ai.controller.ts` and `ai.service.ts`). They provide private search parsing, listing copy drafts, metadata completeness checks, rent guidance from published Rentra listings, activity-based recommendations with reasons, agreement field summaries, unsent reply drafts, maintenance triage, review-tag aggregates, and admin review checklists. Processing stays in Rentra's backend/database; no external model provider is called. These are explainable rule/template and descriptive-statistics features, not generative AI or computer vision. Human review is required for recommendations, safety triage, and moderation signals.

`apps/backend/src/modules/rent-estimate/rent-estimate.service.ts` now compares a listing with at least three available published Rentra comparables before producing a median and quartile range. If the sample is too small, the app omits the estimate rather than using invented training records. `apps/ml-service` remains a standalone scikit-learn demonstration trained on synthetic placeholder data and is not used by the active assistant or listing-save path. `packages/ai-service` is an older standalone rules service and is not called by the current API.

## 10. Main workflows

### Account authentication

1. The user registers or signs in.
2. Login or registration may use an email/SMS challenge when configured.
3. The backend issues access and refresh-token information.
4. Protected API routes require a valid bearer access token.
5. The web/mobile client presents capabilities according to the returned account roles.

### Property discovery and listing

1. A landlord-capable account creates or edits a property/listing.
2. Media, amenities and location data are added through supported APIs.
3. Public listing visibility follows backend listing/publication and verification state.
4. A tenant-capable or guest user searches and opens a listing.
5. Favorites, saved searches, viewings or rental actions can follow from eligible state.

### Rental and tenancy

1. A tenant submits a viewing, rental request or booking.
2. The landlord reviews and decides where authorized.
3. An agreement is created or negotiated through supported agreement operations.
4. Payments and the deposit ledger are recorded; real-money success requires a verified provider adapter.
5. Maintenance, support, reports, disputes and reviews follow the applicable tenancy state.

### Verification and moderation

1. The user submits identity/host/property evidence through verification endpoints.
2. A reviewer inspects the submission and evidence metadata.
3. The admin approves or rejects the submission and records state.
4. Reports, disputes and support tickets follow separate moderation queues.

## 11. Setup

See [Setup Guide](docs/SETUP_GUIDE.md), [Environment Configuration](docs/ENVIRONMENT.md) and [Deployment Guide](docs/DEPLOYMENT.md).

## 12. Verification status

- Backend test suite: 62 passed, 0 failed
- Backend build: passed
- Web build: passed
- Mobile typecheck: passed
- No test coverage percentage was verified
- External credentials and real payment processing were not verified; the active assistant is local rules/data analysis, while the separate ML demo is synthetic and not part of production rent guidance
