# Software Requirements Specification

## 1. Purpose and scope

Rentra is a web-first rental marketplace for discovering rental properties and coordinating the rental relationship through requests, bookings, viewings, agreements, communication, trust/safety and administration. An Expo mobile client exists as a partial companion. The authoritative implementation is the checked-in source and backend API; this SRS describes implemented scope and identifies service dependencies.

## 2. Problem statement

Rental discovery and tenancy coordination can be fragmented across listing sites, calls, documents and informal payment records. Rentra centralizes property discovery and selected rental workflows, while providing verification and moderation concepts.

## 3. Objectives

- Provide public property discovery and listing detail pages.
- Let one account use tenant and landlord capabilities, subject to role/capability data.
- Support rental requests, bookings/viewings, agreements, communication and tenancy support workflows.
- Provide administrator review, verification and safety operations.
- Persist application state in PostgreSQL through Prisma.

## 4. Actors and unified account model

Guest; authenticated user with tenant and/or landlord capability; administrator. Tenant and landlord are not assumed to be separate accounts. Admin access is a privileged role. Authorization must be enforced by API guards/services, not only by UI visibility.

## 5. Functional requirements (source-derived)

FR-01 Authentication supports registration/login, verification-code flows, refresh/logout, email verification and password recovery; Google login is conditional on server configuration.
FR-02 Users can view/update profile data subject to API rules.
FR-03 Guests/users can browse/search listing data and inspect details; location, availability, room and amenity features depend on saved data.
FR-04 Landlord-capable users can create/manage properties/listings; verification submissions are reviewed through admin workflows.
FR-05 Tenant-capable users can favorite/save listings/searches and submit rental requests/bookings/viewing requests where eligible.
FR-06 Landlord-capable users can process rental requests, bookings and viewing requests according to lifecycle rules.
FR-07 Parties can use agreement lifecycle/amendment/termination functionality supported by current controllers/services.
FR-08 Payment records and provider verification/refund flows are modeled; live checkout requires a configured adapter and is not claimed active by this documentation.
FR-09 Users can exchange messages, receive in-app notifications, submit maintenance/support requests and participate in disputes/reports as allowed.
FR-10 Reviews and trust records are supported with eligibility and moderation rules in service code.
FR-11 Admins can inspect users/listings/verification and moderate reports, disputes and support according to admin API permissions; all documented admin operations must be confirmed against controller implementation.
FR-12 Local AI-assisted tools provide explainable parsing, recommendations, triage and summaries; rent guidance compares current published Rentra listings and does not rely on the separate synthetic-data ML demo.

## 6. Non-functional requirements

- Security: JWT-protected routes, role checks, password hashing, input validation, secrets held server-side.
- Integrity: relational constraints, transactions/idempotency where implemented, audit records for selected moderation actions.
- Availability: depends on hosting, PostgreSQL and optional external integrations.
- Usability: responsive web and native mobile interfaces; mobile parity is incomplete.
- Maintainability: feature-oriented NestJS modules, DTOs/services, Prisma schema/migrations, workspace packages.
- Privacy: minimize data sent to optional local assistant; no external LLM is claimed for the rules service.

## 7. Constraints and assumptions

PostgreSQL and Node services must be reachable; external delivery/storage/OAuth/payment services need credentials and setup. The active rent guidance compares Rentra asking listings and is not an independent market valuation. A separate experimental ML demo uses synthetic data and is not used in active rent guidance. Email/SMS delivery and payments are not guaranteed by UI presence. Application behavior can differ from this document after code changes.

## 8. Hardware/software

Development requires a supported Node.js runtime, pnpm 9, PostgreSQL (local or managed), and a modern browser. Optional Python services require Python 3 and package dependencies. Mobile development requires Expo tooling and platform simulator/device. No minimum production sizing was established by repository evidence; size infrastructure from measured workload.
