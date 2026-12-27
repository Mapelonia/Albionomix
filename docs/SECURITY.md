# Security notes

## Authentication

- Auth.js v5, Credentials provider, bcrypt (cost 12), JWT session cookies (14 days).
- `src/proxy.ts` blocks anonymous access to app routes. Pages and server actions check the session again with `requireUser()`. The user id always comes from the session.
- The proxy and the server share one callback set in `src/auth.config.ts`. The proxy needs `session` and `jwt` callbacks there to see the user id. An end-to-end test covers this: a signed-in user must reach `/dashboard`.
- Failed sign-ins do not reveal whether an email exists, and take similar time either way.

## Throttling (table `rate_limits`)

Stored in the database so the limits hold across serverless instances. Fixed windows.

| Rule | Limit | Window |
| --- | --- | --- |
| Failed sign-ins per email | 5 | 15 min |
| Sign-in attempts per IP | 60 | 15 min |
| Registrations per IP | 10 | 1 hour |
| Market price actions per user | 30 | 10 min |

Sign-in throttling runs inside `authorize()`, so direct posts to `/api/auth/callback/credentials` are covered. Emails are stored as a SHA-256 hash. The IP comes from `x-vercel-forwarded-for`, then `x-forwarded-for`. Outside Vercel, make sure your proxy sets and overwrites these headers.

## Data

- `user_onboarding` only records that a user finished the first-time setup. The app layout redirects accounts without a row to `/onboarding`, and the setup action takes the user from the session.

- The calculators' remembered choices (`calculator_selections`) hold only short form values, are re-validated by the same parsers as the page address on every read, and are filtered by the signed-in user's id. Server actions that write them or manual prices require a session, and manual price saves keep the 500 price cap.
- All input is validated with zod on the server.
- Queries use Drizzle (parameterized) and filter by `user_id`. Range checks also exist as database constraints.
- Errors are logged with `logError`, which keeps the error name, database code and first line of the cause. Raw Drizzle errors contain query parameters, including password hashes, and are not logged.
- Database credentials come from environment variables only. `.env*` is git-ignored, except `.env.example`.
- `npm audit --omit=dev` reported 0 vulnerabilities when this was written. Re-run it before deploying.

## Headers

`next.config.ts` sets a Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and HSTS in production. Inline scripts and styles are allowed because Next.js and Tailwind need them. Item images may load from `render.albiononline.com`.

## Known limits

- No email verification and no password reset.
- Registration tells the visitor when an email is already taken (account enumeration is possible there).
- Fixed-window limits allow a short burst at a window edge.
- The per-instance price memo for the optimizer is not shared between instances. It is invalidated by the newest `fetched_at`.
