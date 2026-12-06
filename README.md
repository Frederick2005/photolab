# Oscar's PhotoHub

TanStack Start photography storefront deployed as a Cloudflare Worker.
Data and login: Supabase (Postgres + Auth). Photo files: Cloudflare R2. Payments: Flutterwave mobile money.

## How the pieces fit
- **Browser → Supabase Auth only.** `src/lib/supabase.ts` signs people in and out. The browser never queries tables.
- **Browser → our API.** `src/lib/api.ts` calls `/api/*` with the Supabase access token in the `Authorization` header.
- **API → Supabase Postgres.** `src/server/` verifies the token (`auth.server.ts`), then queries the database as the
  restricted `photolab_app` role through Supabase's pooler (`db.server.ts`). Row level security is on for every table
  and the browser roles (`anon`, `authenticated`) have no table privileges.

## Layout
- `supabase/migrations/` – SQL schema (already applied to the Supabase project; kept for reproducibility).
- `src/server/` – server-only code (`*.server.ts`): DB, auth, pricing, payments, storage, rate limiting.
- `src/routes/api/` – the HTTP API.
- `src/routes/robots[.]txt.ts`, `src/routes/sitemap[.]xml.ts` – robots.txt and sitemap.xml, generated on request.
- `src/lib/api.ts`, `src/lib/supabase.ts` – browser API client and Supabase Auth client.

## Local setup
1. `npm install`
2. Copy `.env.example` to `.env` (browser-visible values) and put server secrets in `.dev.vars`.
3. `npm run dev` (R2 uploads and rate limits need `npm run preview` or a deploy).

## Going live
See [`docs/SETUP.md`](docs/SETUP.md) for the full checklist: database password, Supabase Auth settings, Cloudflare
secrets, payments, first admin, and the Google (Search Console) launch steps.
