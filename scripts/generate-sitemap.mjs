// Generates public/sitemap.xml from live Supabase data. Run at build/deploy
// time (see package.json "build" script) rather than per-request: the
// installed TanStack Start version in this project doesn't expose a stable
// file-based API-route/server-handler primitive yet, and a sitemap doesn't
// need per-request freshness anyway — regenerating it on each deploy is a
// reasonable and simpler tradeoff. Revisit if/when @tanstack/react-start
// ships a documented createServerFileRoute (or equivalent) API and you want
// truly always-fresh sitemap data.
import { createClient } from '@supabase/supabase-js'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const baseUrl = process.env.VITE_SITE_URL || 'https://luminalibrary.com'
const supabaseUrl = process.env.VITE_SUPABASE_URL
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY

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

  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createClient(supabaseUrl, supabaseAnonKey)
    try {
      const [photosRes, collectionsRes, journalRes] = await Promise.all([
        supabase.from('photos').select('slug, updated_at, created_at').order('updated_at', { ascending: false }).limit(500),
        supabase.from('collections').select('slug, created_at').limit(100),
        supabase.from('journal_posts').select('slug, published_at, created_at').eq('published', true).limit(100),
      ])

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
    console.warn('[sitemap] VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY not set — writing static pages only.')
  }

  const outPath = resolve(__dirname, '../public/sitemap.xml')
  writeFileSync(outPath, toXml(entries))
  console.log(`[sitemap] Wrote ${entries.length} URLs to ${outPath}`)
}

main()
