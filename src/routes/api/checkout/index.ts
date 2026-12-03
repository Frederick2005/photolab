import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { query, queryOne, transaction } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'
import { env } from '@/server/env.server'
import { cartItemSchema, priceCart, centsToDecimal, MAX_ITEMS_PER_ORDER } from '@/server/pricing.server'
import { chargeMobileMoney, getUsdToUgxRate } from '@/server/flutterwave.server'
import { withinRateLimit } from '@/server/ratelimit.server'

const MAX_PENDING_ORDERS = 3

const schema = z.object({
  items: z.array(cartItemSchema).min(1).max(MAX_ITEMS_PER_ORDER),
  phone: z
    .string()
    .trim()
    .transform((s) => s.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\+?\d{9,15}$/, 'Please enter a valid mobile money number.')),
  provider: z.enum(['mtn', 'airtel']),
  name: z.string().trim().max(200).optional(),
  // Free-form address fields from the form (name, address, city, postal, country), each bounded.
  shippingAddress: z.record(z.string(), z.string().max(300)).nullish(),
})

export const Route = createFileRoute('/api/checkout/')({
  server: {
    handlers: {
      // Creates a pending order priced entirely from the database, then asks Flutterwave to charge the customer's phone.
      POST: handler(async ({ request }) => {
        const user = await requireUser(request)
        const input = await readJson(request, schema)

        // Per-user limits: every charge sends a payment prompt to a real handset, so don't let one account spam them.
        if (!(await withinRateLimit('strict', `checkout-user:${user.id}`))) {
          throw new HttpError(429, 'Too many checkout attempts. Please wait a minute and try again.')
        }
        const open = await queryOne<{ n: number }>(
          `SELECT count(*)::int AS n FROM orders WHERE user_id = $1 AND status = 'pending' AND created_at > now() - interval '30 minutes'`,
          [user.id],
        )
        if ((open?.n ?? 0) >= MAX_PENDING_ORDERS) {
          throw new HttpError(429, 'You already have payments waiting for approval. Please approve or wait for them to expire before trying again.')
        }

        const priced = await priceCart(input.items)

        const hasPrints = priced.items.some((i) => i.productType === 'print')
        const addr = input.shippingAddress
        if (hasPrints && !(addr?.name?.trim() && addr?.address?.trim() && addr?.city?.trim() && addr?.country?.trim())) {
          throw new HttpError(400, 'A full shipping address is required for print orders.')
        }

        const rate = await getUsdToUgxRate()
        const chargedUgx = Math.round((priced.subtotalCents / 100) * rate)
        const txRef = `PHOTOHUB-${crypto.randomUUID()}`
        const providerKey = input.provider === 'mtn' ? 'flutterwave_mtn' : 'flutterwave_airtel'
        const subtotal = centsToDecimal(priced.subtotalCents)

        // Order + all its lines are created atomically — never a half-built order.
        const order = await transaction(async (q) => {
          const [o] = await q<{ id: string; order_number: string }>(
            `INSERT INTO orders (user_id, status, currency, subtotal, tax, shipping, total, payment_provider, payment_ref,
                                charged_amount, charged_currency, exchange_rate, customer_email, customer_name, customer_phone, shipping_address)
             VALUES ($1, 'pending', 'USD', $2, 0, 0, $2, $3, $4, $5, 'UGX', $6, $7, $8, $9, $10)
             RETURNING id, order_number::text AS order_number`,
            [user.id, subtotal, providerKey, txRef, chargedUgx, rate, user.email, input.name || user.name || user.email, input.phone,
             hasPrints ? JSON.stringify(addr) : null],
          )
          for (const i of priced.items) {
            await q(
              `INSERT INTO order_items (order_id, photo_id, frame_id, size_id, product_type, license, quantity, unit_price, total_price,
                                       title, photographer, thumb_url, frame_name, size_label)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
              [o.id, i.photoId, i.frameId, i.sizeId, i.productType, i.license, i.quantity,
               centsToDecimal(i.unitCents), centsToDecimal(i.totalCents), i.title, i.photographer, i.thumbUrl, i.frameName, i.sizeLabel],
            )
          }
          return o
        })

        const origin = env.siteUrl || new URL(request.url).origin
        const charge = await chargeMobileMoney({
          amount: chargedUgx,
          currency: 'UGX',
          tx_ref: txRef,
          email: user.email,
          phone_number: input.phone,
          network: input.provider === 'mtn' ? 'MTN' : 'AIRTEL',
          fullname: input.name || user.name || user.email,
          redirect_url: `${origin}/checkout?order=${order.id}`,
          customizations: { title: "Oscar's PhotoHub", description: `Order #${order.order_number}` },
          meta: { order_id: order.id, user_id: user.id, provider: input.provider },
        }).catch((err) => {
          console.error('[checkout] Flutterwave request failed', err)
          return null
        })

        if (!charge || charge.status !== 'success') {
          await query(`UPDATE orders SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [order.id])
          if (charge) console.error('[checkout] Flutterwave declined the charge', charge.message)
          throw new HttpError(400, 'The mobile money charge could not be started. Please check the number and try again.')
        }

        return json({ orderId: order.id, orderNumber: order.order_number, txRef, rate, message: 'Approve the payment prompt on your phone.' })
      }, { limiter: 'strict' }),
    },
  },
})
