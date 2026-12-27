# Deploying to Vercel with Neon

## 1. Database (Neon)

1. Create a Neon project. Pick a region close to the Vercel function region.
2. Copy two connection strings from the Neon console (Connect):
   - **Pooled** (host contains `-pooler`): `DATABASE_URL`.
   - **Direct** (no `-pooler`): `DATABASE_URL_UNPOOLED`.
3. Apply the migrations from your machine before the first deploy and before any deploy that adds a migration:
   ```bash
   DATABASE_URL_UNPOOLED="postgresql://..." npm run db:migrate
   ```
   On PowerShell: `$env:DATABASE_URL_UNPOOLED="postgresql://..."; npm run db:migrate`.
   Migrations are in `drizzle/` and are committed. Run them against a Neon branch first when a migration changes data (0004 backfills price overrides).

## 2. Vercel project

1. Import the repository. The framework preset is Next.js. Node 20.12 or newer.
2. Set environment variables for Production, and for Preview if you use it (use a separate Neon branch and a different `AUTH_SECRET` there):

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Pooled Neon string |
   | `DATABASE_URL_UNPOOLED` | Direct Neon string (only needed where you run migrations) |
   | `AUTH_SECRET` | Random 32+ byte secret |
   | `AUTH_URL` | Optional. Set it only if you use a custom domain behind another proxy. |

   Do not set `NEON_HTTP_ENDPOINT`.
3. Deploy. The build needs `DATABASE_URL` and `AUTH_SECRET` to exist but does not connect to the database.

## 3. After the first deploy

- Register an account and open every page once.
- Open Market Prices and press **Get latest prices** to fill the cache. The market API allows 100 requests per minute per IP, and Vercel instances can share IPs. Albionomix stores its request lock and any 429 block in the database, so all instances honor them.
- Check response headers on `/login`: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`.

## Notes

- Migration `0007` adds the `user_onboarding` table and inserts a row for every existing user, so current accounts do not see the first-time setup. Run it before deploying the version that checks it, otherwise the layout query fails.

- Sessions are JWT cookies. Changing `AUTH_SECRET` signs everyone out.
- Rate limit counters live in the `rate_limits` table, so they work across serverless instances. Expired rows are removed occasionally during normal use.
- There are no cron jobs. Prices are fetched on demand by users.
- Long pages (optimizer, dashboard) run server-side against the cached prices. If a function times out on a large cache, raise `maxDuration` for that route.
