import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query, PHOTO_COLS } from '@/server/db.server'

const JOURNAL_CARD_COLS = `id, slug, title, excerpt, cover_url, category, author, published, published_at, created_at`

export const Route = createFileRoute('/api/home')({
  server: {
    handlers: {
      // Everything the home page needs in ONE round trip (was 6 separate browser queries).
      GET: handler(async () => {
        const [featured, collections, bestsellers, limited, journal, hero] = await Promise.all([
          query(`SELECT ${PHOTO_COLS} FROM photos WHERE is_published AND is_featured ORDER BY created_at DESC LIMIT 8`),
          query(`SELECT * FROM collections ORDER BY sort_order, name LIMIT 8`),
          query(`SELECT ${PHOTO_COLS} FROM photos WHERE is_published AND is_bestseller ORDER BY view_count DESC LIMIT 6`),
          query(`SELECT ${PHOTO_COLS} FROM photos WHERE is_published AND is_limited ORDER BY created_at DESC LIMIT 4`),
          query(`SELECT ${JOURNAL_CARD_COLS} FROM journal_posts WHERE published ORDER BY published_at DESC LIMIT 3`),
          query(`SELECT ${PHOTO_COLS} FROM photos WHERE is_published AND is_featured ORDER BY view_count DESC LIMIT 1`),
        ])
        return json({ featured, collections, bestsellers, limited, journal, hero: hero[0] ?? null }, { cache: 'public' })
      }),
    },
  },
})
