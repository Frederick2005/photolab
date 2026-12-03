import { createFileRoute } from '@tanstack/react-router'
import { handler, json, HttpError, readBodyText } from '@/server/http.server'
import { query, queryOne, transaction } from '@/server/db.server'
import { env } from '@/server/env.server'
import { safeEqual, verifyTransaction } from '@/server/flutterwave.server'
import { orderReceiptHtml, sendEmail } from '@/server/email.server'

export const Route = createFileRoute('/api/webhooks/flutterwave')({
  server: {
    handlers: {
      // Register this URL + the "Secret Hash" in the Flutterwave dashboard.
      POST: handler(async ({ request }) => {
        const incoming = request.headers.get('verif-hash') ?? ''
        if (!incoming || !safeEqual(incoming, env.flutterwaveWebhookHash)) throw new HttpError(401, 'Invalid signature')

        const body: any = await readBodyText(request, 256 * 1024).then((t) => { try { return JSON.parse(t) } catch { return null } })
        const event = body?.event
        const data = body?.data
        if (!event || !data) throw new HttpError(400, 'Invalid webhook payload')

        // Audit trail of everything Flutterwave told us (kept even if processing below fails).
        await query(
          `INSERT INTO webhook_events (provider, event_id, payload) VALUES ('flutterwave', $1, $2::jsonb)
           ON CONFLICT (provider, event_id) DO NOTHING`,
          [`${event}:${data.id ?? data.tx_ref}:${data.status}`, JSON.stringify(body)],
        )

        if (event !== 'charge.completed') return json({ received: true, message: 'Event ignored' })

        // Failed charge -> release the order so the customer sees "payment not completed".
        if (data.status === 'failed' && data.tx_ref) {
          await query(`UPDATE orders SET status = 'failed' WHERE payment_ref = $1 AND status = 'pending'`, [data.tx_ref])
          return json({ received: true, message: 'Marked failed' })
        }
        if (data.status !== 'successful') return json({ received: true, message: 'Event ignored' })

        // Never trust the webhook body for money: ask Flutterwave directly, and use ITS tx_ref/amount.
        const verified = await verifyTransaction(data.id)
        const v = verified?.data
        if (verified?.status !== 'success' || v?.status !== 'successful' || !v?.tx_ref) {
          throw new HttpError(400, 'Transaction verification failed')
        }

        const order = await queryOne<any>(
          `SELECT id, status, charged_amount::float8 AS charged_amount, charged_currency FROM orders WHERE payment_ref = $1`,
          [v.tx_ref],
        )
        if (!order) throw new HttpError(404, 'Order not found for this transaction')

        // Underpayment (or wrong currency) must never unlock an order.
        if (order.charged_amount == null || v.currency !== order.charged_currency || Number(v.amount) < order.charged_amount - 1) {
          console.error(`[webhook] amount mismatch order=${order.id} expected=${order.charged_amount} ${order.charged_currency} got=${v.amount} ${v.currency}`)
          throw new HttpError(400, 'Payment amount does not match order')
        }

        if (order.status !== 'pending') return json({ received: true, order_id: order.id, status: order.status }) // already handled

        let paid: any = null
        try {
          paid = await transaction(async (q) => {
            // Atomic pending -> paid: if Flutterwave retries, the second attempt matches zero rows and does nothing.
            const [o] = await q<any>(
              `UPDATE orders SET status = 'paid', paid_at = now(), provider_txn_id = $2
                WHERE id = $1 AND status = 'pending'
            RETURNING id, order_number::text AS order_number, total::float8 AS total, customer_email`,
              [order.id, String(data.id)],
            )
            if (!o) return null
            // Limited editions: the CHECK constraint rejects overselling even if two payments land together.
            const prints = await q<any>(`SELECT photo_id, quantity FROM order_items WHERE order_id = $1 AND product_type = 'print' AND photo_id IS NOT NULL`, [order.id])
            for (const p of prints) {
              await q(`UPDATE photos SET edition_sold = edition_sold + $2 WHERE id = $1 AND edition_size IS NOT NULL`, [p.photo_id, p.quantity])
            }
            return o
          })
        } catch (err: any) {
          if (err?.code === '23514' && err?.constraint === 'photos_edition_not_oversold') {
            // Edition sold out between checkout and payment. Money was taken -> flag for a manual refund.
            console.error(`[webhook] NEEDS REFUND: edition oversold for order ${order.id}`)
            await query(`UPDATE orders SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [order.id])
            await query(
              `INSERT INTO admin_audit_log (action, entity, entity_id, details) VALUES ('payment.needs_refund', 'order', $1, $2::jsonb)`,
              [order.id, JSON.stringify({ reason: 'limited_edition_oversold', flutterwave_txn: data.id })],
            )
            return json({ received: true, order_id: order.id, status: 'needs_refund' })
          }
          throw err
        }

        if (paid?.customer_email) {
          const items = await query<any>(
            `SELECT title, photographer, product_type, license, quantity, total_price::float8 AS total_price FROM order_items WHERE order_id = $1`,
            [paid.id],
          )
          await sendEmail({
            to: paid.customer_email,
            subject: `Order #${paid.order_number} — payment confirmed`,
            html: orderReceiptHtml({ id: paid.id, order_number: paid.order_number, total: paid.total }, items),
          })
        }
        return json({ received: true, order_id: order.id, status: 'paid' })
      }, { limiter: 'none', crossOrigin: true }),
    },
  },
})
