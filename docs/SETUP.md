# Going live: step-by-step

You need: a computer with Node.js 20+, the project (`git clone` + `npm install`), and free accounts at Cloudflare, Neon (already created), and Flutterwave.

## 1. Cloudflare: storage bucket
1. Log in at https://dash.cloudflare.com → **R2 Object Storage** → **Create bucket**.
2. Name it exactly `oscars-photohub-photos`. Leave public access OFF.

## 2. Tell the site where the database and login live
Create a file named `.env` in the project folder (never commit it):

```
VITE_NEON_AUTH_URL=https://ep-mute-fire-bhoup5hz.neonauth.c-10.eu-central-1.aws.neon.tech/photolab/auth
VITE_SITE_URL=https://YOUR-DOMAIN-OR-workers.dev-ADDRESS
```

## 3. Log in to Cloudflare and add the secrets
```
npx wrangler login
npx wrangler secret put DATABASE_URL            # the photolab_app connection string from Neon (pooled host)
npx wrangler secret put NEON_AUTH_JWKS_URL      # https://ep-mute-fire-bhoup5hz.neonauth.c-10.eu-central-1.aws.neon.tech/photolab/auth/.well-known/jwks.json
npx wrangler secret put SITE_URL                # same address as VITE_SITE_URL
npx wrangler secret put FLUTTERWAVE_SECRET_KEY  # Flutterwave dashboard → Settings → API keys
npx wrangler secret put FLUTTERWAVE_WEBHOOK_HASH  # any long random text you invent; you paste the same text into Flutterwave in step 6
```
Optional (order emails + contact form alerts): `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_INBOX`.

First, **rotate the database password** (it was shown in chat): Neon console → your project → Roles → `photolab_app` → Reset password, then use the new connection string above.

## 4. Deploy
```
npm run deploy
```
Wrangler prints your site address (`https://oscars-photohub.<something>.workers.dev`). Use it as `VITE_SITE_URL`/`SITE_URL` if you have no domain yet (re-run steps 2–4 after you change it).
Custom domain: Cloudflare dashboard → Workers → your worker → Settings → Domains.

Note: Cloudflare's free Workers plan has a very small CPU allowance; if pages show error 1102, switch to the $5/month Workers plan.

## 5. Allow your site to sign people in
Neon console → your project → **Auth** → **Domains** → add your site address (e.g. `https://oscars-photohub.xxx.workers.dev`), including the `https://`.

## 6. Payments (Flutterwave)
Flutterwave dashboard → Settings → **Webhooks**:
- URL: `https://YOUR-SITE/api/webhooks/flutterwave`
- Secret hash: the exact text you used for `FLUTTERWAVE_WEBHOOK_HASH`
Test with Flutterwave's test keys first, then switch to live keys (`wrangler secret put FLUTTERWAVE_SECRET_KEY` again).

## 7. Make yourself the admin
1. Open your site and **sign up** with your own email.
2. Neon console → SQL Editor, run (with your email):
```sql
UPDATE neon_auth."user" SET role = 'admin' WHERE email = 'you@example.com';
```
3. Sign out and in again, then open `/admin` on your site.

## 8. Add your content (everything is in /admin)
- **Categories & collections**: eight starter categories are already there. Add collections (e.g. "Murchison Falls") with a cover image.
- **Photos → Upload a photo**: choose one full-quality JPEG/PNG/WebP. The site makes the watermarked preview and thumbnail itself, reads camera details from the file, and keeps your original private for buyers of the digital download. Fill in the title, story, prices, category, and what is for sale.
- **Journal**: write posts with a cover image.
- **Orders**: see paid orders, the shipping address for prints, and mark them shipped / delivered.
- **Messages**: contact-form messages.

## 9. Before real customers
- Place a test order with Flutterwave test keys and confirm: order turns `paid`, receipt/download works in **Account**.
- Check `Orders` shows it.
- Run `npx wrangler tail` while testing to watch for errors.
