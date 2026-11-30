# Administrator Guide

## Access

Use an account with the administrator role. Protect admin credentials and do not share sessions. Admin APIs are expected to be guarded; hiding a link in the UI is not authorization.

## Review workflow

1. Inspect dashboard counts and open the appropriate queue.
2. Select a submission/report/dispute/support item and review its details and evidence.
3. Confirm the target and current state before taking action.
4. Approve/reject or change status only through the action exposed by the current page/controller. Provide required reason/notes.
5. Confirm the server response and audit history before communicating a decision externally.

## Users and property moderation

Verification submissions (identity/host/property) are distinct from account records. Do not mark an account verified through a nonexistent direct action; use the relevant submission workflow. Suspend/reinstate actions require reasons and may have role restrictions. Handle submitted evidence as confidential.

## Reports, disputes and support

Review target, reporter, description and history. Investigation notes/status changes do not necessarily send a message to the reporter; verify UI/controller semantics before promising contact. Support replies are distinct from internal audit notes. Record factual, concise reasons and avoid unnecessary personal data.

## Audit and security

Use least privilege, preserve audit records, avoid destructive database edits, and never expose secrets or private evidence. Payment status must be grounded in provider-verified records, not a browser redirect.

## Scope caveat

Admin pages evolve. This guide describes source-backed patterns, not every control in every deployment. Swagger and the current admin controllers are authoritative for available operations.
