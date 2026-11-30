# Use Cases

Actors share one Rentra identity; a user may have tenant and landlord capabilities. Exact eligibility is checked by backend services.

## Tenant-capable user

1. Browse and filter published properties; open details and contact owner where allowed.
2. Save favorites/searches; request a viewing, rental, or short-stay booking where offered.
3. Track the request and respond to agreement actions available to the user.
4. Use messages, notifications, payment history, support, maintenance, reports/disputes and reviews where the corresponding record makes the action eligible.

## Landlord/property owner

1. Create/edit property and listing data; submit ownership evidence for review where supported.
2. Review incoming rental requests/bookings and make supported decisions.
3. Manage availability/viewing responses, agreements and amendments/termination actions.
4. Communicate with tenants, manage maintenance/support records, and review received trust/review information.

## Administrator

1. Authenticate with an admin-capable account.
2. Inspect dashboard, users and property/listing verification queues.
3. Review submitted details/evidence and approve/reject only through supported moderation workflow.
4. Review report/dispute/support queues, record notes/status decisions, and apply permitted moderation actions.
5. Review audit history. Avoid claiming actions not exposed by current admin controller.

## Authentication and verification

Register/login -> receive/verify code when challenge configured -> token session -> JWT-protected action. Password recovery uses a token flow. Verification submissions are distinct from login identity and require reviewer decisions. Google sign-in and delivery channels are configuration-dependent.

## Property review and rental journey

Landlord submits property/listing -> visibility/verification state follows backend lifecycle -> tenant discovers listing -> viewing/rental request or booking -> landlord response -> agreement and optional amendments/termination -> payment records if provider flow is configured -> support, maintenance and review actions when eligible.

## Communication and safety

Participants open a conversation associated with supported context, send messages, and receive in-app notices. Reports/disputes are submitted with target/reason and processed by authorized staff. Support tickets use a message thread and ticket status.

## Payment caveat

Payment entities, records and provider callback/verification methods exist. Successful real-money movement must not be inferred without an implemented provider adapter and verified provider configuration.
