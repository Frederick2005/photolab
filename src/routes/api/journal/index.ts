import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'

export const Route = createFileRoute('/api/journal/')({
  server: {
    handlers: {
      GET: handler(async () => {
        const items = await query(
          `SELECT id, slug, title, excerpt, cover_url, category, author, published, published_at, created_at
             FROM journal_posts WHERE published ORDER BY published_at DESC`,
        )
        return json({ items }, { cache: 'public' })
      }),
    },
  },
})
