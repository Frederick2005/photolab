import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { audit } from '@/server/sql.server'

// Only sensible fulfilment moves. 'paid' can only ever be set by the verified payment webhook.
const ALLOWED_FROM: Record<string, string[]> = {
  shipped: ['paid'],
  delivered: ['shipped'],
  refunded: ['paid', 'shipped', 'delivered'],
  cancelled: ['pending'],
}

export const Route = createFileRoute('/api/admin/orders/$id')({
  server: {
    handlers: {
      PATCH: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = z.string().uuid().parse(params.id)
        const { status } = await readJson(request, z.object({ status: z.enum(['shipped', 'delivered', 'refunded', 'cancelled']) }))

        await transaction(async (q) => {
          const rows = await q(`UPDATE orders SET status = $2 WHERE id = $1 AND status = ANY($3::text[]) RETURNING id`, [id, status, ALLOWED_FROM[status]])
          if (rows.length === 0) throw new HttpError(409, `This order cannot move to "${status}" from its current status.`)
          await audit(q, admin.id, 'order.status', 'order', id, { status })
        })
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
