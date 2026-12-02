import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'

export const Route = createFileRoute('/api/categories')({
  server: {
    handlers: {
      GET: handler(async () => {
        const items = await query(`SELECT * FROM categories ORDER BY sort_order, name`)
        return json({ items }, { cache: 'public' })
      }),
    },
  },
})
