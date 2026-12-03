import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readQuery } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'

const schema = z.object({
  status: z.enum(['pending', 'paid', 'failed', 'cancelled', 'shipped', 'delivered', 'refunded']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
})

export const Route = createFileRoute('/api/admin/orders/')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        await requireAdmin(request)
        const { status, page } = readQuery(request, schema)
        const items = await query(
          `SELECT o.id, o.order_number, o.status, o.total::float8 AS total, o.currency, o.payment_provider, o.customer_email,
                  o.customer_name, o.customer_phone, o.shipping_address, o.paid_at, o.created_at,
                  (SELECT count(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
                  (SELECT bool_or(oi.product_type = 'print') FROM order_items oi WHERE oi.order_id = o.id) AS has_prints
             FROM orders o WHERE ($1::text IS NULL OR o.status = $1)
            ORDER BY o.created_at DESC LIMIT 50 OFFSET $2`,
          [status ?? null, (page - 1) * 50],
        )
        return json({ items })
      }, { limiter: 'strict' }),
    },
  },
})
