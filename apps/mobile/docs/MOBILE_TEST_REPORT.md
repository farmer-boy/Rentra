# Mobile Test Report

## Current verification

- `npm run typecheck` in `apps/mobile`: **PASS** after adding report triage and resolution workflows.
- `npx expo export --platform android --output-dir <temp-dir>`: **PASS** after adding report triage and resolution; Metro bundled Android JavaScript (1065 modules) and emitted a 3.19 MB Hermes bundle including public home/contact, map pins, image-picker, maps, readable local AI results, agreement amendments, payment receipt access, landlord availability, admin support and reports.
- `git diff --check`: **PASS**; only line-ending conversion warnings were printed for existing CRLF/LF differences.
- Latest Android export produced `metadata.json`, assets, and the 3.17 MB Hermes bundle with exit code 0; the output was generated successfully.
- `pnpm --filter mobile typecheck`: **BLOCKED by environment**; pnpm tried to open its dependency-store SQLite database and got `ERR_SQLITE_ERROR`.
- Android device/emulator runtime: not run; export confirms the bundle, not live-device behavior.
- iOS simulator: not run; this Windows environment does not provide an iOS simulator.

## Not yet exercised against a live backend

- OTP login/register and refresh rotation.
- Browse, save, request, landlord decision and admin verification flows.
- Landlord property create/edit, 5-photo minimum and 15-photo maximum, image upload/removal, map search/pin, and verification submission.
- Messaging send/read and profile editing.
- All 10 local AI tool screens/endpoint calls compile, but their responses have not been exercised against a running backend. Browse filters, saved-search create/reopen/delete, favorite removal, booking create/cancel, agreement cancellation requests/responses, dispute creation, and API-backed records also remain untested against a live API.
- Agreement cancellation and amendment proposal/response flows have not yet been exercised against a live API.
- Public contact form submission has not yet been exercised against a live API.
- Payment history and receipt retrieval have not yet been exercised against a live API. Payment initiation remains unavailable until a backend payment provider adapter is configured.
- Landlord availability read/block/maintenance/unblock flows have not yet been exercised against a live API or device.
- Admin support ticket filtering, replies, status changes, warnings, restrictions and restoration have not yet been exercised against a live API/device.
- Admin report filtering, target inspection, assignment, investigation notes and resolution/rejection have not yet been exercised against a live API/device.
- Android device/emulator testing with a reachable `EXPO_PUBLIC_API_URL`.
