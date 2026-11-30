# Sequence Diagrams

These diagrams show the architecture-level source-supported flow; optional integrations and state rules depend on service configuration.

## Authentication

```mermaid
sequenceDiagram
 actor User
 participant UI as Web/Mobile
 participant API as NestJS AuthController
 participant Auth as AuthService
 participant DB as Prisma/PostgreSQL
 User->>UI: Submit credentials or registration data
 UI->>API: POST /api/auth/...
 API->>Auth: Validate DTO and process flow
 Auth->>DB: Read/write user, token or challenge records
 DB-->>Auth: Persisted result
 Auth-->>UI: Result and token/challenge response
```

## Property submission and moderation

```mermaid
sequenceDiagram
 actor Owner
 actor Admin
 participant UI
 participant API
 participant Service
 participant DB
 Owner->>UI: Submit property/listing and evidence
 UI->>API: Authenticated property request
 API->>Service: Validate identity, data and ownership
 Service->>DB: Persist property/listing/submission
 Admin->>API: Inspect verification queue
 API->>DB: Load submission and evidence metadata
 Admin->>API: Approve/reject with supported action
 API->>DB: Update review state and audit record
```

## Rental request/viewing

```mermaid
sequenceDiagram
 actor Tenant
 actor Landlord
 participant Client
 participant API
 participant DB
 Tenant->>Client: Request rental or viewing
 Client->>API: Authenticated create request
 API->>DB: Validate eligibility and persist
 Landlord->>Client: Review request
 Client->>API: Respond with decision
 API->>DB: Apply allowed transition and notifications
```

## Agreement and review

```mermaid
sequenceDiagram
 actor PartyA
 actor PartyB
 participant API
 participant Service
 participant DB
 PartyA->>API: Agreement action/amendment/termination
 API->>Service: Check participant, status and payload
 Service->>DB: Persist state transition
 DB-->>Service: Current agreement state
 PartyB->>API: Respond to eligible action
 API->>Service: Re-check eligibility
 Service->>DB: Persist response/audit/notification
 Note over PartyA,PartyB: Review eligibility follows agreement state and service rules
```

## Payments and messaging

Payments use provider callback/signature verification only when an adapter is implemented/configured; UI redirects are not proof of payment. Messages are authorized via conversation membership, persisted by API/Prisma and made available through message endpoints; do not assume WebSocket delivery unless code/configuration explicitly supplies it.
