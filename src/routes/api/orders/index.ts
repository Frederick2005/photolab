import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'
import { ORDER_COLS } from '@/server/orders.server'

export const Route = createFileRoute('/api/orders/')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        const user = await requireUser(request)
        const items = await query(`SELECT ${ORDER_COLS} FROM orders o WHERE o.user_id = $1 ORDER BY o.created_at DESC LIMIT 100`, [user.id])
        return json({ items })
      }),
    },
  },
})
