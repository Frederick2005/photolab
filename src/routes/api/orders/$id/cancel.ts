import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, HttpError } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'

export const Route = createFileRoute('/api/orders/$id/cancel')({
  server: {
    handlers: {
      // A customer may cancel only their own order, and only while it is still unpaid.
      POST: handler(async ({ request, params }) => {
        const user = await requireUser(request)
        const id = z.string().uuid().parse(params.id)
        const rows = await query(
          `UPDATE orders SET status = 'cancelled' WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING id`,
          [id, user.id],
        )
        if (rows.length === 0) throw new HttpError(409, 'This order cannot be cancelled.')
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
