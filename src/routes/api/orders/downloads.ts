import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'
import { ITEM_SELECT, PAID_STATUSES } from '@/server/orders.server'

export const Route = createFileRoute('/api/orders/downloads')({
  server: {
    handlers: {
      // Every paid digital item the signed-in user owns (the account "Downloads" tab).
      GET: handler(async ({ request }) => {
        const user = await requireUser(request)
        const items = await query(
          `${ITEM_SELECT} WHERE o.user_id = $1 AND o.status = ANY($2::text[]) AND oi.product_type = 'digital' ORDER BY o.created_at DESC`,
          [user.id, PAID_STATUSES],
        )
        return json({ items })
      }),
    },
  },
})
