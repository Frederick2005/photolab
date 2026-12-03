import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'

export const Route = createFileRoute('/api/collections/')({
  server: {
    handlers: {
      GET: handler(async () => {
        const items = await query(`SELECT * FROM collections ORDER BY sort_order, name`)
        return json({ items }, { cache: 'public' })
      }),
    },
  },
})
