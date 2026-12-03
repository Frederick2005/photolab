// Generates public/sitemap.xml from the Neon database (set SITEMAP_DATABASE_URL or DATABASE_URL). Run at build/deploy
// time (see package.json "build" script) rather than per-request: the
// installed TanStack Start version in this project doesn't expose a stable
// file-based API-route/server-handler primitive yet, and a sitemap doesn't
// need per-request freshness anyway — regenerating it on each deploy is a
// reasonable and simpler tradeoff. Revisit if/when @tanstack/react-start
// ships a documented createServerFileRoute (or equivalent) API and you want
// truly always-fresh sitemap data.
import { neon } from '@neondatabase/serverless'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const baseUrl = process.env.VITE_SITE_URL || 'https://luminalibrary.com'
const databaseUrl = process.env.SITEMAP_DATABASE_URL || process.env.DATABASE_URL

const staticPages = [
  { url: baseUrl, changefreq: 'daily', priority: 1 },
  { url: `${baseUrl}/explore`, changefreq: 'daily', priority: 0.9 },
  { url: `${baseUrl}/collections`, changefreq: 'weekly', priority: 0.8 },
  { url: `${baseUrl}/print-shop`, changefreq: 'weekly', priority: 0.8 },
  { url: `${baseUrl}/downloads`, changefreq: 'weekly', priority: 0.8 },
  { url: `${baseUrl}/journal`, changefreq: 'weekly', priority: 0.7 },
  { url: `${baseUrl}/about`, changefreq: 'monthly', priority: 0.6 },
  { url: `${baseUrl}/contact`, changefreq: 'monthly', priority: 0.5 },
  { url: `${baseUrl}/licensing`, changefreq: 'monthly', priority: 0.5 },
  { url: `${baseUrl}/privacy`, changefreq: 'yearly', priority: 0.3 },
  { url: `${baseUrl}/terms`, changefreq: 'yearly', priority: 0.3 },
  { url: `${baseUrl}/copyright`, changefreq: 'yearly', priority: 0.3 },
  { url: `${baseUrl}/cookies`, changefreq: 'yearly', priority: 0.3 },
]

function toXml(entries) {
  const items = entries
    .map(
      (e) => `  <url>
    <loc>${e.url}</loc>
    <lastmod>${(e.lastModified ?? new Date()).toISOString()}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>\n`
}

async function main() {
  let entries = staticPages

  if (databaseUrl) {
    const sql = neon(databaseUrl)
    try {
      const [photos, collections, journal] = await Promise.all([
        sql.query('SELECT slug, updated_at, created_at FROM photos WHERE is_published ORDER BY updated_at DESC LIMIT 500'),
        sql.query('SELECT slug, created_at FROM collections LIMIT 100'),
        sql.query('SELECT slug, published_at, created_at FROM journal_posts WHERE published LIMIT 100'),
      ])
      const photosRes = { data: photos }, collectionsRes = { data: collections }, journalRes = { data: journal }

      const photoPages = (photosRes.data || []).map((p) => ({
        url: `${baseUrl}/photos/${p.slug}`,
        lastModified: new Date(p.updated_at || p.created_at || Date.now()),
        changefreq: 'monthly',
        priority: 0.7,
      }))
      const collectionPages = (collectionsRes.data || []).map((c) => ({
        url: `${baseUrl}/collections/${c.slug}`,
        lastModified: new Date(c.created_at || Date.now()),
        changefreq: 'monthly',
        priority: 0.6,
      }))
      const journalPages = (journalRes.data || []).map((j) => ({
        url: `${baseUrl}/journal/${j.slug}`,
        lastModified: new Date(j.published_at || j.created_at || Date.now()),
        changefreq: 'monthly',
        priority: 0.5,
      }))

      entries = [...staticPages, ...photoPages, ...collectionPages, ...journalPages]
    } catch (err) {
      console.warn('[sitemap] Falling back to static pages only:', err.message)
    }
  } else {
    console.warn('[sitemap] DATABASE_URL not set — writing static pages only.')
  }

  const outPath = resolve(__dirname, '../public/sitemap.xml')
  writeFileSync(outPath, toXml(entries))
  console.log(`[sitemap] Wrote ${entries.length} URLs to ${outPath}`)
}

main()
