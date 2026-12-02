# API Documentation

Base path: `/api`. Interactive runtime reference: `/api/docs`. Inventory is extracted from NestJS controller decorators. Exact DTO schemas, authentication decorators, response envelopes, and role restrictions vary by handler; each source controller is linked below. Use Swagger generated from the running code for exact schemas.

## Security and response conventions

JWT-protected operations require `Authorization: Bearer <accessToken>`. Admin operations are guarded by administrator role checks where declared. Services also enforce record ownership and state. Global validation transforms DTOs and strips undeclared properties. Common HTTP failures are 400 validation/state error, 401 unauthenticated, 403 forbidden, 404 missing resource, 409 conflict; response bodies are Nest exception-dependent and are not asserted as uniform.

## `admin`

Source: [`apps/backend/src/modules/admin/admin.controller.ts`](../apps/backend/src/modules/admin/admin.controller.ts)

- `GET /api/admin/users`
- `GET /api/admin/users/:id`
- `POST /api/admin/users/:id/notices`
- `POST /api/admin/users/:id/suspend`
- `POST /api/admin/users/:id/unsuspend`
- `POST /api/admin/users/:id/verify`
- `GET /api/admin/landlord-profiles`
- `PATCH /api/admin/landlord-profiles/:id/verify`
- `GET /api/admin/listings`
- `GET /api/admin/properties`
- `GET /api/admin/bookings`
- `GET /api/admin/rental-requests`
- `GET /api/admin/agreements`
- `GET /api/admin/payments`
- `GET /api/admin/reviews`
- `GET /api/admin/audit-events`
- `GET /api/admin/notifications`
- `PATCH /api/admin/listings/:id/verify`
- `PATCH /api/admin/listings/:id/flag`
- `GET /api/admin/disputes`
- `GET /api/admin/disputes/:id`
- `PATCH /api/admin/disputes/:id/resolve`
- `POST /api/admin/disputes/:id/resolve`
- `PATCH /api/admin/disputes/:id/status`
- `POST /api/admin/disputes/:id/assign`
- `POST /api/admin/disputes/:id/notes`
- `POST /api/admin/disputes/:id/request-information`
- `PATCH /api/admin/disputes/:id/close`
- `GET /api/admin/dashboard/stats`
- `GET /api/admin/dashboard/activity`

## `agreements`

Source: [`apps/backend/src/modules/agreements/agreements.controller.ts`](../apps/backend/src/modules/agreements/agreements.controller.ts)

- `GET /api/agreements/my`
- `POST /api/agreements/:id/presence`
- `GET /api/agreements/:id`
- `PATCH /api/agreements/:id/terminate`
- `PATCH /api/agreements/:id/termination-requests/:requestId/respond`
- `PATCH /api/agreements/:id/termination-requests/:requestId/outcome`
- `POST /api/agreements/:id/termination-requests/:requestId/reviews`
- `POST /api/agreements/:id/amendments`
- `PATCH /api/agreements/:id/amendments/:amendmentId/respond`

## `auth`

Source: [`apps/backend/src/modules/auth/auth.controller.ts`](../apps/backend/src/modules/auth/auth.controller.ts)

- `POST /api/auth/register`
- `POST /api/auth/register/verify`
- `POST /api/auth/register/resend-code`
- `POST /api/auth/login`
- `POST /api/auth/google/login`
- `POST /api/auth/login/verify`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/verify-email`
- `POST /api/auth/verify-email/request`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `GET /api/auth/me`

## `boost`

Source: [`apps/backend/src/modules/boost/boost.controller.ts`](../apps/backend/src/modules/boost/boost.controller.ts)

- `GET /api/boost/catalog`
- `POST /api/boost/orders`
- `GET /api/boost/orders/my`
- `GET /api/boost/orders/:id`

## `contact`

Source: [`apps/backend/src/modules/contact/contact.controller.ts`](../apps/backend/src/modules/contact/contact.controller.ts)

- `POST /api/contact/message`
- `GET /api/contact/messages`
- `GET /api/contact/message/:id`
- `PATCH /api/contact/message/:id/read`
- `DELETE /api/contact/message/:id`

## `deposit-ledger`

Source: [`apps/backend/src/modules/deposit-ledger/deposit-ledger.controller.ts`](../apps/backend/src/modules/deposit-ledger/deposit-ledger.controller.ts)

- `GET /api/deposit-ledger/agreements/:agreementId`
- `POST /api/deposit-ledger/agreements/:agreementId`
- `PATCH /api/deposit-ledger/:id/confirm`
- `PATCH /api/deposit-ledger/:id/dispute`

## `disputes`

Source: [`apps/backend/src/modules/disputes/disputes.controller.ts`](../apps/backend/src/modules/disputes/disputes.controller.ts)

- `POST /api/disputes`
- `GET /api/disputes/my`
- `GET /api/disputes/:id`

## `favorites`

Source: [`apps/backend/src/modules/favorites/favorites.controller.ts`](../apps/backend/src/modules/favorites/favorites.controller.ts)

- `GET /api/favorites`
- `GET /api/favorites/:listingId`
- `POST /api/favorites/:listingId`
- `DELETE /api/favorites/:listingId`

## `listings`

Source: [`apps/backend/src/modules/listings/listings.controller.ts`](../apps/backend/src/modules/listings/listings.controller.ts)

- `POST /api/listings`
- `GET /api/listings`
- `GET /api/listings/featured`
- `GET /api/listings/rent-estimate`
- `GET /api/listings/area-insights`
- `GET /api/listings/landlord/my-listings`
- `GET /api/listings/landlord/analytics`
- `GET /api/listings/:id`
- `PATCH /api/listings/:id/hostel-beds/:bedId/status`
- `POST /api/listings/:id/view`
- `PATCH /api/listings/:id`
- `PATCH /api/listings/:id/publish`
- `PATCH /api/listings/:id/unpublish`
- `PATCH /api/listings/:id/availability`
- `POST /api/listings/:id/images`
- `POST /api/listings/:id/images/upload`
- `DELETE /api/listings/:id/images/:imageId`
- `PUT /api/listings/:id/amenities`
- `DELETE /api/listings/:id`

## `locations`

Source: [`apps/backend/src/modules/locations/locations.controller.ts`](../apps/backend/src/modules/locations/locations.controller.ts)

- `GET /api/locations/countries`
- `GET /api/locations/provinces`
- `GET /api/locations/cities`
- `GET /api/locations/areas`
- `GET /api/locations/search`
- `GET /api/locations/:id`

## `maintenance`

Source: [`apps/backend/src/modules/maintenance/maintenance.controller.ts`](../apps/backend/src/modules/maintenance/maintenance.controller.ts)

- `POST /api/maintenance`
- `GET /api/maintenance/my`
- `GET /api/maintenance/received`
- `PATCH /api/maintenance/:id/status`

## `conversations`

Source: [`apps/backend/src/modules/messages/conversations.controller.ts`](../apps/backend/src/modules/messages/conversations.controller.ts)

- `POST /api/conversations`
- `GET /api/conversations`
- `GET /api/conversations/:id`
- `POST /api/conversations/:id/messages`
- `GET /api/conversations/:id/messages`

## `messages`

Source: [`apps/backend/src/modules/messages/messages.controller.ts`](../apps/backend/src/modules/messages/messages.controller.ts)

- `POST /api/messages/conversation/:otherUserId`
- `GET /api/messages/conversations`
- `GET /api/messages/conversation/:conversationId`
- `POST /api/messages/conversation/:conversationId/send`
- `PATCH /api/messages/conversation/:conversationId/:messageId`
- `DELETE /api/messages/conversation/:conversationId/:messageId`
- `POST /api/messages/conversation/:conversationId/:messageId/star`
- `GET /api/messages/unread-count`
- `GET /api/messages/notifications`
- `POST /api/messages/notifications/:notificationId/read`
- `POST /api/messages/conversation/:conversationId/read`
- `POST /api/messages/conversation/:conversationId/unread`
- `POST /api/messages/conversation/:conversationId/archive`
- `POST /api/messages/conversation/:conversationId/unarchive`
- `POST /api/messages/conversation/:conversationId/mute`
- `POST /api/messages/conversation/:conversationId/unmute`
- `POST /api/messages/conversation/:conversationId/favorite`
- `POST /api/messages/conversation/:conversationId/pin`
- `POST /api/messages/conversation/:conversationId/block`
- `DELETE /api/messages/conversation/:conversationId`
- `POST /api/messages/conversation/:conversationId/clear`

## `notifications`

Source: [`apps/backend/src/modules/notifications/notifications.controller.ts`](../apps/backend/src/modules/notifications/notifications.controller.ts)

- `GET /api/notifications`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/read-all`
- `DELETE /api/notifications`
- `PATCH /api/notifications/:id/read`

## `payments`

Source: [`apps/backend/src/modules/payments/payments.controller.ts`](../apps/backend/src/modules/payments/payments.controller.ts)

- `POST /api/payments`
- `GET /api/payments/my`
- `GET /api/payments/tenant/my-payments`
- `GET /api/payments/agreement/:agreementId`
- `GET /api/payments`
- `POST /api/payments/providers/:provider/webhook`
- `POST /api/payments/:id/verify`
- `POST /api/payments/:id/refund`
- `GET /api/payments/:id/receipt`
- `GET /api/payments/:id`

## `amenities`

Source: [`apps/backend/src/modules/properties/amenities.controller.ts`](../apps/backend/src/modules/properties/amenities.controller.ts)

- `GET /api/amenities`

## `properties`

Source: [`apps/backend/src/modules/properties/properties.controller.ts`](../apps/backend/src/modules/properties/properties.controller.ts)

- `POST /api/properties`
- `GET /api/properties`
- `GET /api/properties/search`
- `GET /api/properties/nearby`
- `POST /api/properties/:id/room-types`
- `GET /api/properties/:id/room-types`
- `GET /api/properties/:id/availability`
- `POST /api/properties/:id/availability/block`
- `DELETE /api/properties/:id/availability/block`
- `POST /api/properties/:id/view`
- `GET /api/properties/:id/stats`
- `GET /api/properties/:id`
- `PATCH /api/properties/:id`
- `DELETE /api/properties/:id`
- `POST /api/properties/:id/repost`
- `POST /api/properties/:id/images`
- `PATCH /api/properties/:id/images/:imageId`
- `DELETE /api/properties/:id/images/:imageId`
- `POST /api/properties/:id/amenities`
- `DELETE /api/properties/:id/amenities/:amenityId`
- `PATCH /api/properties/:id/status`
- `POST /api/properties/:id/managers`
- `DELETE /api/properties/:id/managers/:userId`

## `room-types`

Source: [`apps/backend/src/modules/properties/room-types.controller.ts`](../apps/backend/src/modules/properties/room-types.controller.ts)

- `PATCH /api/room-types/:id`
- `DELETE /api/room-types/:id`

## `ai`

Source: [`apps/backend/src/modules/recommendations/ai.controller.ts`](../apps/backend/src/modules/recommendations/ai.controller.ts)

- `POST /api/ai/search/parse`
- `POST /api/ai/listing/copy`
- `POST /api/ai/listing/:id/scan`
- `POST /api/ai/rent/guidance`
- `POST /api/ai/recommendations`
- `POST /api/ai/agreement/:id/explain`
- `POST /api/ai/chat/:id/draft`
- `POST /api/ai/maintenance/triage`
- `POST /api/ai/reviews/summary`
- `POST /api/ai/admin/listing/:id/risk`

## `recommendations`

Source: [`apps/backend/src/modules/recommendations/recommendations.controller.ts`](../apps/backend/src/modules/recommendations/recommendations.controller.ts)

- `GET /api/recommendations` — optional authentication; returns rule-based ranked listings. Authenticated responses are recorded as recommendation exposures for evaluation.
- `GET /api/recommendations/preferences` — authenticated; returns the caller's preference summary.
- `GET /api/recommendations/interactions?limit=50` — authenticated; returns only the caller's views, favorites and feedback.
- `POST /api/recommendations/:listingId/interactions` — authenticated; body: `{"type":"VIEWED|FAVORITED|INTERESTED|NOT_INTERESTED"}`. The user ID always comes from the token.

## Recommendation evaluation (admin only)

### Recommendation model operations (admin only)

- `GET /api/admin/analytics/recommendations/model` reports whether the internal FastAPI service and model are active, plus database exposure/user/batch counts and minimum data thresholds.
- `POST /api/admin/analytics/recommendations/model/train` prepares labels from recommendation exposures, later feedback, favorites, and attributed clicks, then asks the private ML service to train. No user identifiers or free-text fields are sent to Python. Unclicked exposures are not treated as negative examples. The endpoint returns `INSUFFICIENT_DATA` until real data satisfies thresholds.

Both routes require a bearer token for an `ADMIN` account. Example status response when no exposure data exists:

```json
{
  "configured": false,
  "modelActive": false,
  "dataStatus": "INSUFFICIENT_DATA",
  "observedExposures": 0,
  "uniqueUsers": 0,
  "recommendationBatches": 0,
  "minimums": { "labelledExamples": 100, "uniqueUsers": 10, "positiveExamples": 25, "negativeExamples": 25, "recommendationBatches": 10 },
  "accuracyClaimed": false
}
```

Authenticated `GET /api/recommendations` responses identify `strategy` as `ML_LOGISTIC_REGRESSION` only when a valid model ranking was returned; otherwise it reports `RULE_BASED`. The numeric score is a relative 0–100 ranking score and is not a model accuracy percentage.

Source: [`apps/backend/src/modules/admin/admin.controller.ts`](../apps/backend/src/modules/admin/admin.controller.ts)

- `GET /api/admin/analytics/recommendations?days=30&k=5` — requires an administrator bearer token. `days` is 1–365 and `k` is 1–20.

Example response shape (counts and rates depend on the live database):

```json
{
  "totals": {
    "recommendationsGenerated": 120,
    "propertiesViewedFromRecommendations": 32,
    "interestedProperties": 14,
    "favoritedProperties": 9,
    "rejectedRecommendations": 3,
    "scoredRecommendations": 120
  },
  "metrics": {
    "precisionAtK": 0.4,
    "recallAtK": 0.67,
    "clickThroughRate": 0.2667,
    "interestedRate": 0.1167,
    "favoriteConversionRate": 0.075,
    "notInterestedRate": 0.025,
    "averageMatchScore": 61.25,
    "labelCoverageAtK": 0.5
  },
  "dataStatus": "MEASURED",
  "dataSource": "LIVE_DATABASE",
  "isSimulated": false,
  "accuracyClaimed": false
}
```

The sample values above are illustrative only, not reported project results. Precision counts explicitly confirmed relevant top-K results (Interested or Favorited) over top-K exposures; `labelCoverageAtK` shows the proportion with explicit positive or negative feedback. Recall is measured among relevant properties actually served in the selected period, not every relevant property in the full inventory. Match scores are explainable rule-based ranking scores, not machine-learning accuracy. Metrics are `null` or `INSUFFICIENT_DATA` when the database has too little evidence.

## `listings`

Source: [`apps/backend/src/modules/rent-estimate/rent-estimate.controller.ts`](../apps/backend/src/modules/rent-estimate/rent-estimate.controller.ts)

- `POST /api/listings/estimate-rent`

## `reports`

Source: [`apps/backend/src/modules/reports/reports.controller.ts`](../apps/backend/src/modules/reports/reports.controller.ts)

- `POST /api/reports`
- `GET /api/reports/my`
- `GET /api/reports/:id`
- `GET /api/reports`
- `GET /api/reports/:id`
- `POST /api/reports/:id/assign`
- `POST /api/reports/:id/resolve`
- `POST /api/reports/:id/notes`
- `POST /api/reports/:id/request-information`
- `POST /api/reports/:id/suspend-user`
- `POST /api/reports/:id/remove-listing`
- `POST /api/reports/:id/restore-listing`
- `POST /api/reports/:id/reinstate-user`
- `PATCH /api/reports/:id/status`

## `saved-searches`

Source: [`apps/backend/src/modules/saved-searches/saved-searches.controller.ts`](../apps/backend/src/modules/saved-searches/saved-searches.controller.ts)

- `POST /api/saved-searches`
- `GET /api/saved-searches`
- `PATCH /api/saved-searches/:id`
- `DELETE /api/saved-searches/:id`

## `support`

Source: [`apps/backend/src/modules/support/support.controller.ts`](../apps/backend/src/modules/support/support.controller.ts)

- `POST /api/support/tickets`
- `GET /api/support/tickets`
- `GET /api/support/tickets/:id`
- `POST /api/support/tickets/:id/replies`
- `GET /api/support/admin/tickets`
- `PATCH /api/support/admin/tickets/:id/status`
- `POST /api/support/admin/tickets/:id/warn`
- `POST /api/support/admin/tickets/:id/replies`
- `POST /api/support/admin/users/:id/restrict`
- `POST /api/support/admin/users/:id/restore`

## `users`

Source: [`apps/backend/src/modules/users/users.controller.ts`](../apps/backend/src/modules/users/users.controller.ts)

- `GET /api/users/me`
- `PATCH /api/users/me`
- `POST /api/users/me/landlord-profile`
- `GET /api/users/me/landlord-profile`
- `PATCH /api/users/me/landlord-profile`
- `POST /api/users`
- `GET /api/users`
- `GET /api/users/:id`
- `PUT /api/users/:id`
- `PATCH /api/users/:id`
- `POST /api/users/:id/suspend`
- `POST /api/users/:id/unsuspend`
- `POST /api/users/:id/verify`
- `DELETE /api/users/:id`

## `verification`

Source: [`apps/backend/src/modules/verification/verification.controller.ts`](../apps/backend/src/modules/verification/verification.controller.ts)

- `POST /api/verification/phone/send`
- `POST /api/verification/phone/confirm`
- `POST /api/verification/submissions`
- `POST /api/verification/properties/:id`
- `GET /api/verification/me`
- `GET /api/verification/admin/submissions`
- `GET /api/verification/admin/submissions/:id`
- `PATCH /api/verification/admin/submissions/:id`
- `POST /api/verification/admin/submissions/:id/revoke`

## `viewings`

Source: [`apps/backend/src/modules/viewings/viewings.controller.ts`](../apps/backend/src/modules/viewings/viewings.controller.ts)

- `GET /api/viewings/my`
- `POST /api/viewings`
- `PATCH /api/viewings/:id/respond`
- `PATCH /api/viewings/:id/cancel`

## Payloads and response examples

Payload field names are defined in the linked controller DTOs; endpoints without DTO bodies take path/query/current-user data as shown by their method signatures. A typical bearer request uses `Authorization: Bearer <token>`. Success shape is handler-specific (some return `{ data: ... }`, others return records directly). Do not rely on a generic success/error envelope. Swagger provides generated schemas and examples where decorators define them.

## Important endpoint semantics

- Payment initiation resolves amount and payer on the server. Real payment completion depends on provider adapter/signature verification, which is not established by schema presence alone.
- Admin user verification submission route may reject direct verification; use the identity/host/property submission workflow.
- Optional integrations (OAuth, email/SMS, and uploads) require server configuration. The active AI-assisted routes use local backend rules and the Rentra database; they do not require a separate provider.

## AI-assisted API behavior

The active `POST /api/ai/*` routes are NestJS controller operations, not proxies to a FastAPI server. All require a bearer JWT, an allowed role, and the DTO's `consent: true` field. They use explainable local rules/templates and selected Rentra database data. They do not call an external model provider or analyze photo pixels. Listing risk is advisory and must not approve/reject a property automatically.

The active rent estimate `POST /api/listings/estimate-rent` accepts `city`, `area`, `bedrooms`, `bathrooms`, `sizeMarla`, `furnished`, and optional `listedRent`. The backend compares the input with currently available published Rentra listings, requiring at least three comparables. It returns a median (`fair_rent`), an interquartile range (`confidence_range`), optional relative badge, and a notice describing its Rentra-only sample. The range is descriptive, not a statistical confidence guarantee or independent market valuation. If there are too few listings, it returns a service error instead of synthetic estimates.

`apps/ml-service` exposes a separate optional FastAPI demo at `/health` and `/predict`; its checked-in training data is synthetic and it is not called by the active API. `packages/ai-service` is also an older standalone assistant not called by the active API. Neither service should be presented as active production AI integration.
