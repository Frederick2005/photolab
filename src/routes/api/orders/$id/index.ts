import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, HttpError } from '@/server/http.server'
import { queryOne } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'
import { ORDER_COLS, itemsForOrder } from '@/server/orders.server'

const idSchema = z.string().uuid('Invalid order id')

export const Route = createFileRoute('/api/orders/$id/')({
  server: {
    handlers: {
      // Order detail + status. Also what the checkout page polls while waiting for the mobile-money payment.
      GET: handler(async ({ request, params }) => {
        const user = await requireUser(request)
        const id = idSchema.parse(params.id)
        const order = await queryOne(`SELECT ${ORDER_COLS} FROM orders o WHERE o.id = $1 AND o.user_id = $2`, [id, user.id])
        if (!order) throw new HttpError(404, 'Order not found')
        const items = await itemsForOrder(user.id, id)
        return json({ order, items })
      }),
    },
  },
})
