# Mobile API Mapping

Backend controllers are authoritative. All paths below are relative to `/api`; authentication and role rules remain enforced by NestJS.

| Mobile area | Backend module/controller | API group |
| --- | --- | --- |
| Auth/session | `auth/auth.controller.ts` | `/auth/*` login, register, verify, refresh, logout, me, password recovery |
| Profile/users | `users/users.controller.ts`, `auth/auth.controller.ts` | `/users/*`, `/auth/me` |
| Public discovery/home | `listings/listings.controller.ts`, `locations/locations.controller.ts` | `/listings/featured`, `/locations/cities`, `/listings` search/detail/filters, rent estimate, area insights; guest map pins use latitude/longitude included in listing results |
| Property ownership | `properties/properties.controller.ts`, `amenities.controller.ts`, `room-types.controller.ts` | `/properties/*`, amenities, room types, availability, images, repost |
| Mobile landlord property editor | `properties/properties.controller.ts`, `verification/verification.controller.ts`, `listings/listings.controller.ts` | `POST/PATCH /properties`, multipart `POST /properties/:id/images`, image delete, `PUT /listings/:listingId/amenities`, `POST /verification/properties/:id` |
| Locations | `locations/locations.controller.ts` | `/locations/countries`, provinces, cities, areas, search, detail |
| Rental requests | `rental-requests/rental-requests.controller.ts` | `/rental-requests/*` tenant and landlord actions |
| Bookings | `bookings/bookings.controller.ts` | `/bookings/*` |
| Viewing appointments | `viewings/viewings.controller.ts` | `/viewings/*` |
| Agreements | `agreements/agreements.controller.ts` | `/agreements/*` amendments and termination workflows |
| Payments/deposits | `payments/payments.controller.ts`, `deposit-ledger/deposit-ledger.controller.ts` | `/payments/*`, `/deposit-ledger/*` |
| Favorites/saved searches | `favorites/favorites.controller.ts`, `saved-searches/saved-searches.controller.ts` | `/favorites/*`, `/saved-searches/*` |
| Messaging | `messages/conversations.controller.ts`, `messages/messages.controller.ts` | `/conversations/*` thread/send; open threads poll every 7 seconds |
| Notifications | `notifications/notifications.controller.ts` | `/notifications/*` |
| Reviews/trust | `reviews/reviews.controller.ts`, `trust-score/trust-score.controller.ts` | `/reviews/*`, `/users/:id/trust-score` |
| Verification | `verification/verification.controller.ts` | `/verification/*` user, host and property submissions/reviews |
| Safety/support | `reports/reports.controller.ts`, `disputes/disputes.controller.ts`, `support/support.controller.ts`, `maintenance/maintenance.controller.ts` | `/reports/*`, `/disputes/*`, `/support/*`, `/maintenance/*` |
| Local AI | `recommendations/ai.controller.ts` | `/ai/*`; current backend-local rules, never call an internal service URL from mobile |
| Recommendations/boost | `recommendations/recommendations.controller.ts`, `boost/boost.controller.ts` | `/recommendations/*`, `/boost/*` |
| Admin/audit/contact | `admin/admin.controller.ts`, `audit/audit.controller.ts`, `contact/contact.controller.ts` | `/admin/*`, `/audit/*`, `/contact/*`; admin authorization always checked server-side |

## Client conventions

- Use the shared Axios instance in `src/api/client.ts`; do not create one client per screen.
- Use TanStack Query for server state, keys by resource and identity, and invalidate after mutations.
- Store access/refresh tokens only with Expo Secure Store on native platforms. The web fallback must not be presented as secure native storage.
- Configure `EXPO_PUBLIC_API_URL` per environment. Never bundle JWT secrets, database credentials, Cloudinary secrets, or private service URLs.
- Translate backend validation responses into visible form errors; preserve loading, empty, retry and offline states.
- Add endpoint-specific mobile API modules as each workflow is implemented, based on the matching web service and controller DTOs.

## Native property editor

- The editor keeps property fields, exact map coordinates, and unuploaded photo selections on-device while the wizard is open. It requires at least 5 and allows up to 15 JPG/PNG/WebP photos, checks at least 720×720 and 10 MB, and uploads through the existing owner-authorized property endpoints.
- Evidence links are sent only when the owner submits the verification request; they are not part of listing creation or public browsing data. The backend controls visibility and verification status.
- Map address search uses Photon (`photon.komoot.io`) and is not a backend Rentra endpoint. Android Google map tiles require `ANDROID_GOOGLE_MAPS_API_KEY` at native build time; iOS uses Apple Maps.
