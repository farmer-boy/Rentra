# Environment Configuration

Never copy real `.env` values into documentation, screenshots, logs, or version control. `.env.example` is the variable-name source. Required values depend on the feature being run.

| Variable | Purpose | Scope / notes |
|---|---|---|
| `DATABASE_URL` | Prisma pooled/runtime PostgreSQL connection | Backend/database; required |
| `DIRECT_URL` | Direct PostgreSQL connection for Prisma operations | Backend/database; required by schema |
| `JWT_SECRET` | Signs/verifies authentication tokens | Backend secret; use a strong unique value |
| `JWT_EXPIRES_IN` | Access-token expiry setting | Backend; configured value format as supported by auth implementation |
| `PORT` | Backend listening port | Defaults to 3000 in `main.ts` |
| `FRONTEND_URL` | Frontend origin/password-reset integration | Backend; CORS allowlist and links |
| `API_PUBLIC_URL` | Public API base for server integrations | Backend; set to deployed API URL |
| `VITE_API_BASE_URL` / `VITE_API_URL` | Web API base override | Browser build-time values; never put server secrets here |
| `GOOGLE_CLIENT_ID` | Backend Google sign-in client configuration | Optional; Google login fails if not configured |
| `VITE_GOOGLE_CLIENT_ID` | Browser OAuth client ID | Optional; public client identifier, not a secret |
| `BREVO_API_KEY` | Transactional email API authentication | Backend secret; keep it in Render environment variables, never in frontend configuration |
| `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Verified sender identity for transactional email | Backend; verify the sender in Brevo before sending |
| `ADMIN_EMAIL` | Recipient for contact-form notifications | Backend; optional |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | SMS delivery | Optional; credentials are server secrets |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image upload service | Optional; secret stays backend-side |
| `ML_SERVICE_URL` | Fair-rent model service URL | Optional; sample defaults to local port 8001 |
| `AI_SERVICE_URL` | Private deterministic AI service URL | Configure only if confirmed by backend source/config |
| `EXPO_PUBLIC_API_URL` | Mobile API base URL | Public build-time URL, not a credential |

Payment variables appear in `.env.example`, but the code comments state provider adapters are not implemented/configured; presence of credentials alone does not enable safe checkout. Local service default ports are not proof of production availability.

## Safe configuration steps

1. Copy `.env.example` to an ignored `.env` file.
2. Configure PostgreSQL URLs and JWT secret first.
3. For registration codes, login codes, verification links, and password reset emails, configure the Brevo API key and a verified sender. The backend calls Brevo's HTTPS transactional email API, so it does not use Gmail SMTP ports.
3. Add optional integration credentials only when the corresponding provider setup is complete.
4. Configure web/mobile API URLs for the target environment.
5. Confirm `.env` is ignored by Git; rotate any credential accidentally committed or shared.
