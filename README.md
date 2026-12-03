# Oscar's PhotoHub

TanStack Start photography storefront deployed as a Cloudflare Worker.
Data: Neon Postgres. Login: Neon Auth. Photo files: Cloudflare R2. Payments: Flutterwave mobile money.

## Layout
- `db/migrations/` – SQL schema (apply in order: 0001, 0002).
- `src/server/` – server-only code (`*.server.ts`): DB, auth, pricing, payments, storage, rate limiting.
- `src/routes/api/` – the HTTP API. The browser never talks to the database directly.
- `src/lib/api.ts`, `src/lib/neon-auth.ts` – browser API client and Neon Auth client.

## Local setup
1. `npm install`
2. Copy `.env.example` to `.env` (browser-visible values) and put server secrets in `.dev.vars`.
3. `npm run dev` (R2 uploads and rate limits need `npm run preview` or a deploy).

## Deploy
1. Create the R2 bucket `oscars-photohub-photos`.
2. Set secrets: `npx wrangler secret put DATABASE_URL` (and `NEON_AUTH_JWKS_URL`, `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`, `SITE_URL`; optional `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_INBOX`).
3. Set `VITE_NEON_AUTH_URL` and `VITE_SITE_URL` as build variables, add your domain as a Neon Auth trusted domain.
4. Register `https://<your-domain>/api/webhooks/flutterwave` in the Flutterwave dashboard.
5. `npm run deploy`
6. Make your first admin by setting `role = 'admin'` for your user in `neon_auth."user"`.
