# Rentra Mobile Implementation Plan

## Audit summary

- `apps/web` is the source UI reference: React 19/Vite, React Router, Tailwind, Outfit typography, warm cream surfaces, dark brown text/actions, and separate navy admin navigation.
- The web router exposes public browsing/auth, roughly 40 shared tenant/landlord workspace routes, and a separate admin route group. Repeated routes such as reviews/trust and listing details share web components.
- `apps/backend` is the business-logic source of truth. It exposes NestJS REST modules for auth, users, listings/properties, locations, rentals/bookings/viewings, agreements, payments/deposits, favorites/saved searches, messaging/notifications, reviews/trust, verification, safety/support, AI, and admin/audit.
- `apps/mobile` now boots the Rentra navigator instead of the stale starter placeholder. The current native slice includes secure OTP sessions, guest listing browse/detail, landlord request decisions and a property create/edit/photo/location wizard, tenant/landlord/admin overviews, admin verification and user lookup, account editing, role-aware service menus, API-backed resource lists, messaging, viewings, agreement/deposit summaries, reviews/trust, maintenance, support, notifications, discovery tools, and local Rentra AI forms. It remains a partial port of the full web product.
- Expo SDK 54 / React Native 0.81.5 / React 19 are installed. Navigation stack, Query, Axios, Zustand, Secure Store, Expo Image Picker and React Native Maps are present. `expo-image-picker ~17.0.11` and `react-native-maps 1.20.1` were added after user approval; no package versions were changed.
- Expo's configured entry is `index.ts`; it imports `./App` without an extension. Both `App.tsx` and `App.js` currently render Rentra's navigator and React Query provider, and Android export succeeds. Keep the duplicate entry files aligned or consolidate them in a follow-up cleanup.
- The mobile API client already defaults to the Android emulator host and accepts `EXPO_PUBLIC_API_URL`; iOS simulator and real devices need an explicit reachable URL. No backend secret should be added to the mobile bundle.
- Mobile auth now supports registration/login email-code verification, password recovery/reset, access/refresh token rotation, logout and server-side session restore. Phone verification UI remains outstanding.

## Screen inventory and status

| Area | Web reference | Mobile status | Planned native implementation |
| --- | --- | --- | --- |
| Public | Home, listings, listing details, compare, contact/help | Partial | Signed-out users now enter a native Rentra home with featured listings, city shortcuts, location search, and a Contact form connected to the support inbox. Guest browse/detail, city/area/budget/type filters, comparison, area/rent tools, and map pins for the currently loaded results are implemented. Advanced filter controls, map-region search, and complete pagination remain. The landlord property editor includes an in-app searchable map picker. |
| Auth | Login, register, verify email, recover/reset password | Implemented slice | Email OTP, reset, refresh/session restore implemented. Phone verification and polished validation states remain. |
| Tenant | Dashboard, saved listings/searches, requests, bookings, viewings, agreements, payments, messages, notifications, support, disputes, maintenance, reviews/trust, AI, rent estimate, profile/settings | Partial | Dashboard, browse/detail/filter/save search, requests, saved listing/search management, short-stay booking/cancellation, messages, viewings, agreement/deposit view, cancellation request/response, and landlord-proposed rent/deposit amendment response are connected, alongside maintenance, support, disputes, notifications, reviews/trust, AI, discovery tools, account editing, payment history and verified receipt retrieval. Payment initiation requires a configured backend provider adapter, which is currently absent. Profile preferences and live-backend/device verification remain. |
| Landlord | Dashboard, property CRUD, request/booking/viewing/availability, agreements, payments/income, tenants, maintenance, verification, boost, reviews/trust, AI, profile/settings | Partial | Dashboard, property publish/pause/repost, request and viewing decisions, availability range view/block/maintenance/unblock, messages, agreement/deposit view, cancellation request/response, and rent/deposit amendment proposals are connected, alongside maintenance, reviews/trust, disputes, support, AI, and API-backed resource pages. Finance/boost actions and device/live-backend workflow checks remain. Property create/edit, 5–15 photo picking/upload/removal, exact searchable map location and private evidence-link submission are implemented but still need device/live-backend verification. |
| Admin | Dashboard/analytics, users, listings/properties, verification queues, bookings/requests, agreements/payments, reports/disputes/reviews, messages/support/notifications/audit, profile/settings | Partial | Protected overview, verification approve/reject with evidence, user search, report triage with filters/details/assignment/audited investigation notes and resolution/rejection, and a support queue with conversations/replies/status/warnings/timed support restrictions/restoration are connected. Listing/dispute/review moderation, user management actions, analytics depth, and other queue details remain. |
| Shared | Messages, notifications, profile, settings, support | Partial | Message inbox/thread with polling/send, account editing, notification read/clear, and support ticket create/reply are connected. All 10 existing local AI endpoints now have role-gated mobile tools with per-action consent and readable result fields. Chat drafts are never sent automatically and listing checks do not analyze photo contents. Password/phone changes, theme/language preferences, and role-specific profile details remain. |

## Phases

1. **Foundation and app entry** — complete: Rentra entry, tokens/components, Query provider, role-aware navigators and bottom tabs.
2. **Public and auth** — partial: native public home/contact, email OTP, password recovery/reset, session refresh, guest/authenticated browse and detail, city/area/budget/type filters, save listing/search, rental request, compare, area insights, and rent estimate. Map pins for the current browse results and the searchable property-editor map are implemented; map-region search and complete pagination remain.
3. **Tenant workflows** — partial: dashboard, requests, saved homes/searches, booking creation/cancellation, messages, viewings, agreement/deposit summary, cancellation and amendment response flows, reviews/trust, maintenance, disputes, support, notifications, local AI tools, account editing, and resource pages. Payment actions, profile preferences, and live-backend/device checks remain.
4. **Landlord workflows** — partial: dashboard, property publish/pause/repost, property create/edit wizard with phone photos, location search/map pin, evidence-link submission, rental-request and viewing decisions, availability date-range view/block/maintenance/unblock, messages, agreement/deposit summary, cancellation and amendment proposal flows, reviews/trust, disputes, support, local AI tools, and resource pages. Finance/boost actions and live-backend/device workflow checks remain.
5. **Admin workflows** — partial: protected overview, verification queue with evidence/approve/reject, searchable users, listing risk-review helper, reports triage and resolution, and support queue with audited replies/status/warn/restrict/restore controls. Listing removal/user suspension and reinstatement, dispute/review moderation, user management actions and other queue details remain read-only or incomplete.
6. **Quality and platform checks** — ongoing: TypeScript and Android Expo export pass after current changes. Device API workflows and UI review still need an Android device/emulator; no iOS simulator is available here.

## Rules

- Keep one Rentra account; landlord capability is an additional workspace for the same identity.
- Do not copy business rules into the client. Call the existing backend and respect server authorization.
- Preserve the web design tokens, adapting desktop navigation/tables into native tabs, drawers, sheets and cards.
- Do not claim a screen is complete until its data and primary actions are wired to a real API.
- No commits or pushes without the user's explicit instruction.

## Current blockers / environment notes

- Physical-device API access requires setting `EXPO_PUBLIC_API_URL` to a LAN-reachable or deployed backend address; localhost is only suitable for simulator/emulator-specific setups.
- Android map tiles require `ANDROID_GOOGLE_MAPS_API_KEY` at native build time. `app.config.js` reads that environment variable; never commit the key. iOS uses the native Apple map provider.
- Phone photo selection and searchable location selection are implemented, but actual device permission prompts, map rendering, Cloudinary upload, verification, and saved-property edit flows still require a reachable backend and device/emulator check.
- This Windows environment cannot run an iOS simulator. Android verification is limited to available Expo/device tooling.
- `pnpm --filter mobile typecheck` currently triggers pnpm's dependency-store SQLite error in this environment. `npm run typecheck` from `apps/mobile` works and is the current direct validation path.
