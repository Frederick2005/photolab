# Supabase migration - what to apply

Copy everything in this folder over your repo (same paths), then:

1. **Delete these files** (Neon-only or replaced by dynamic routes):
   - `db/migrations/0001_init.sql`, `db/migrations/0002_hardening.sql`, `db/migrations/0003_security_fixes.sql`
   - `public/robots.txt`, `public/sitemap.xml` (static files would shadow the new dynamic routes)
   - `scripts/generate-sitemap.mjs`
2. Run `npm install` (this replaces the Neon packages with `@supabase/supabase-js` and `pg` and refreshes `package-lock.json`; commit the new lock file).
3. Run `npm run typecheck`, then follow `docs/SETUP.md`.

Photo storage now uses Supabase Storage (private bucket `photos`, already set up) instead of Cloudflare R2, so no R2/card is needed
and the `r2_buckets` entry is gone from wrangler.jsonc. Add the Cloudflare secret `SUPABASE_SECRET_KEY`.

FIX for the home/data pages returning 500 on Cloudflare: server-rendered pages now call the API in-process (src/server.ts + src/lib/api.ts)
instead of fetching their own public address, which Cloudflare blocks (it answers 404).

FIX for pages not becoming interactive: vite.config.ts now builds the Worker in the `ssr` environment.

Changed: vite.config.ts, package.json, wrangler.jsonc, .env.example, README.md, docs/SETUP.md, src/server.ts, src/server/{env,db,auth,storage}.server.ts,
src/lib/{api.ts,auth-context.tsx,neon-auth.ts}, src/routes/{__root,signup,photos/$slug}.tsx
New: src/lib/supabase.ts, src/routes/reset-password.tsx, src/routes/robots[.]txt.ts, src/routes/sitemap[.]xml.ts,
public/favicon.svg, supabase/migrations/20261205000000_photolab_supabase_schema.sql
