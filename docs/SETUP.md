# Going live: step-by-step

You need: Node.js 20+, the project (`git clone` + `npm install`), and accounts at Supabase (project **photolab**, already
created and migrated), Cloudflare, and Flutterwave.

## 1. Give the API role a password (Supabase)
The database tables are already created. The restricted role the API uses, `photolab_app`, has no password yet.
Supabase dashboard → **SQL Editor**, run (pick your own long password, **letters and numbers only** so it needs no URL encoding):

```sql
ALTER ROLE photolab_app WITH PASSWORD 'REPLACE-WITH-A-LONG-RANDOM-PASSWORD';
```
Never commit or paste this password anywhere except step 3.

## 2. Find the connection string
Supabase dashboard → **Connect** → **Transaction pooler** (port 6543). It looks like:
`postgresql://postgres.<ref>:[YOUR-PASSWORD]@aws-0-<region>.pooler.supabase.com:6543/postgres`
Change the user from `postgres.<ref>` to **`photolab_app.<ref>`** and put the password from step 1 in. Use the exact host the
dashboard shows. Do not add `?sslmode=`.

## 3. Cloudflare: secrets
Photos are stored in Supabase Storage (private bucket `photos`, already created), so **no R2 and no card are needed**.
Add each secret in the Cloudflare dashboard: your Worker → **Settings → Variables and Secrets → Add → type: Secret**
Or from a terminal (`npx wrangler login`, then):
```
npx wrangler secret put DATABASE_URL              # the string from step 2
npx wrangler secret put SUPABASE_SECRET_KEY       # Supabase → Project Settings → API Keys → Secret keys (server-only!)
npx wrangler secret put SITE_URL                  # https://your-domain.com (no trailing slash)
npx wrangler secret put FLUTTERWAVE_SECRET_KEY    # Flutterwave → Settings → API keys
npx wrangler secret put FLUTTERWAVE_WEBHOOK_HASH  # any long random text; reuse it in step 6
```
Optional (order emails + contact alerts): `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_INBOX`.
`SUPABASE_URL` is already in `wrangler.jsonc`. Only if sign-in fails with "unauthenticated" on a valid login, the project may
still use the legacy JWT secret: add `SUPABASE_JWT_SECRET` (Supabase → Project Settings → JWT Keys).

## 4. Build settings
Create `.env` next to `package.json` (never commit it) from `.env.example`. Set `VITE_SITE_URL` to your real address.
Then `npm run deploy`. Wrangler prints the `*.workers.dev` address if you have no domain yet; use it as `VITE_SITE_URL`/`SITE_URL`
and redeploy later when the domain is ready. Custom domain: Cloudflare → Workers → your worker → Settings → Domains.

## 5. Supabase Auth settings (Authentication → …)
- **URL Configuration**: Site URL = your address. Add Redirect URLs: `https://your-domain.com/**` and `http://localhost:3000/**`.
  Password-reset and confirmation links break without these.
- **Sign In / Providers → Email**: keep "Confirm email" ON for a real shop. Set minimum password length to 8.
- **SMTP Settings**: the built-in email sender is for testing only and is heavily rate-limited. Before launch, connect your own
  SMTP provider (Resend, Postmark, etc.) or confirmation and reset emails will stop arriving.

## 6. Payments (Flutterwave)
Dashboard → Settings → **Webhooks**: URL `https://YOUR-SITE/api/webhooks/flutterwave`, secret hash = your `FLUTTERWAVE_WEBHOOK_HASH`.
Test with test keys first, then switch to live keys (`wrangler secret put FLUTTERWAVE_SECRET_KEY` again).

## 7. Make yourself the admin
1. Open the site and **sign up** with your email (confirm it if asked).
2. Supabase → SQL Editor:
```sql
UPDATE public.profiles SET role = 'admin' WHERE email = 'you@example.com';
```
3. Sign out and in again, then open `/admin`.
To ban someone: `UPDATE public.profiles SET banned = true WHERE email = '…';`

## 8. Add your content (everything is in /admin)
Collections, photos (upload makes the watermarked preview, thumbnail and EXIF automatically), journal posts, orders, messages.
Google only sees what is published, so add a good set of photos before asking it to crawl the site.

## 9. Before real customers
Place a test order with Flutterwave test keys: the order turns `paid`, the receipt and download work in **Account**, and
**Orders** shows it. Watch `npx wrangler tail` while testing.

## 10. Launch on Google
The site already ships: a per-page title, description and canonical link, Open Graph/Twitter tags, schema.org JSON-LD
(Organization, WebSite, and Product on every photo), an auto-updating `/sitemap.xml` with image entries, a correct
`/robots.txt`, a favicon, and `noindex` on private pages (account, checkout, sign-in, admin, API).

1. Put the site on its real domain (step 4) and set `VITE_SITE_URL` / `SITE_URL` to it, then redeploy.
2. Open `https://your-domain.com/robots.txt` and `/sitemap.xml` and confirm they show your domain.
3. **Google Search Console** → add your property.
   - Easiest: **Domain** property and the DNS TXT record Google gives you (Cloudflare DNS).
   - Or **URL prefix** with the HTML tag method: put the `content="…"` value in `.env` as `VITE_GOOGLE_SITE_VERIFICATION`, redeploy, then click Verify.
4. Search Console → **Sitemaps** → submit `sitemap.xml`.
5. **URL Inspection** → test your home page and one photo page → **Request indexing**.
6. Check a photo page in Google's **Rich Results Test** (Product).
7. Optional: **Google Analytics 4**. It needs a consent banner wired to the existing cookie notice and a CSP update, so ask before adding it.
