# photolab

Oscar's PhotoHub is a TanStack Start photography storefront deployed as a Cloudflare Worker, with Supabase providing authentication, data, storage, and Edge Functions.

## Local development

Create a `.env` file with the public Supabase settings:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

Then run:

```bash
npm install
npm run dev
```

## Cloudflare deployment

Configure the Supabase values as build/deployment environment variables. The payment Edge Functions also require `FLUTTERWAVE_SECRET_KEY` and `FLUTTERWAVE_WEBHOOK_HASH` as Supabase secrets. Deploy the Supabase functions and register `flutterwave-webhook` in the Flutterwave dashboard before accepting live payments.

```bash
npm run build
npm run deploy
```
