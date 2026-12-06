import { createFileRoute } from '@tanstack/react-router'
import { handler } from '@/server/http.server'
import { query } from '@/server/db.server'
import { env } from '@/server/env.server'

type Entry = { path: string; lastmod?: Date; changefreq: string; priority: number; image?: { url: string; title: string } }

const STATIC_PAGES: Entry[] = [
  { path: '', changefreq: 'daily', priority: 1 },
  { path: '/explore', changefreq: 'daily', priority: 0.9 },
  { path: '/collections', changefreq: 'weekly', priority: 0.8 },
  { path: '/print-shop', changefreq: 'weekly', priority: 0.8 },
  { path: '/downloads', changefreq: 'weekly', priority: 0.8 },
  { path: '/journal', changefreq: 'weekly', priority: 0.7 },
  { path: '/about', changefreq: 'monthly', priority: 0.6 },
  { path: '/contact', changefreq: 'monthly', priority: 0.5 },
  { path: '/licensing', changefreq: 'monthly', priority: 0.5 },
  { path: '/privacy', changefreq: 'yearly', priority: 0.3 },
  { path: '/terms', changefreq: 'yearly', priority: 0.3 },
  { path: '/copyright', changefreq: 'yearly', priority: 0.3 },
  { path: '/cookies', changefreq: 'yearly', priority: 0.3 },
]

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

const asDate = (v: unknown): Date | undefined => {
  const d = v ? new Date(v as any) : undefined
  return d && !Number.isNaN(d.getTime()) ? d : undefined
}

/**
 * Built from the database on request (and cached for an hour), so new photos, collections and journal
 * posts reach Google without a redeploy.
 */
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        const site = env.siteUrl || new URL(request.url).origin
        const abs = (u: string) => (/^https?:\/\//i.test(u) ? u : `${site}${u.startsWith('/') ? '' : '/'}${u}`)
        let entries: Entry[] = STATIC_PAGES
        let cache = 'public, max-age=3600, s-maxage=3600'

        try {
          const [photos, collections, journal] = await Promise.all([
            query<any>(
              `SELECT slug, title, image_url, updated_at, created_at FROM photos WHERE is_published ORDER BY updated_at DESC LIMIT 2000`,
            ),
            query<any>(`SELECT slug, created_at FROM collections ORDER BY sort_order, created_at LIMIT 500`),
            query<any>(`SELECT slug, published_at, created_at FROM journal_posts WHERE published ORDER BY published_at DESC LIMIT 500`),
          ])
          entries = [
            ...STATIC_PAGES,
            ...photos.map((p): Entry => ({
              path: `/photos/${encodeURIComponent(p.slug)}`,
              lastmod: asDate(p.updated_at ?? p.created_at),
              changefreq: 'monthly',
              priority: 0.7,
              image: { url: abs(p.image_url), title: p.title },
            })),
            ...collections.map((c): Entry => ({
              path: `/collections/${encodeURIComponent(c.slug)}`,
              lastmod: asDate(c.created_at),
              changefreq: 'monthly',
              priority: 0.6,
            })),
            ...journal.map((j): Entry => ({
              path: `/journal/${encodeURIComponent(j.slug)}`,
              lastmod: asDate(j.published_at ?? j.created_at),
              changefreq: 'monthly',
              priority: 0.5,
            })),
          ]
        } catch (err) {
          // Serve the fixed pages rather than an error, and retry soon.
          console.error('[sitemap] database unavailable, serving static pages only', err)
          cache = 'public, max-age=60'
        }

        const urls = entries
          .map((e) => {
            const image = e.image
              ? `\n    <image:image><image:loc>${esc(e.image.url)}</image:loc><image:title>${esc(e.image.title)}</image:title></image:image>`
              : ''
            return `  <url>\n    <loc>${esc(site + e.path)}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod.toISOString()}</lastmod>` : ''}\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>${image}\n  </url>`
          })
          .join('\n')

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>\n`
        return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': cache } })
      }),
    },
  },
})
