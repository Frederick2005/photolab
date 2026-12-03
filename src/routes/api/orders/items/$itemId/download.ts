import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, clientIp, HttpError } from '@/server/http.server'
import { query, queryOne } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'
import { getBucket } from '@/server/storage.server'
import { PAID_STATUSES } from '@/server/orders.server'

const MAX_DOWNLOADS_PER_ITEM = 10

export const Route = createFileRoute('/api/orders/items/$itemId/download')({
  server: {
    handlers: {
      // Streams the full-resolution file — only to the paying owner, only after payment is confirmed.
      GET: handler(async ({ request, params }) => {
        const user = await requireUser(request)
        const itemId = z.string().uuid('Invalid download link').parse(params.itemId)

        const row = await queryOne<any>(
          `SELECT oi.id, oi.product_type, o.status, o.user_id,
                  coalesce(p.title, oi.title) AS title, p.original_key, p.image_url
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             LEFT JOIN photos p ON p.id = oi.photo_id
            WHERE oi.id = $1`,
          [itemId],
        )
        // 404 (not 403) for someone else's item so ids can't be probed.
        if (!row || row.user_id !== user.id) throw new HttpError(404, 'Download not found')
        if (!PAID_STATUSES.includes(row.status)) throw new HttpError(403, 'Payment has not been confirmed for this order yet.')
        if (row.product_type !== 'digital') throw new HttpError(400, 'Only digital items can be downloaded.')

        let body: ReadableStream | null = null
        let contentType = 'application/octet-stream'
        let contentLength: string | null = null

        if (row.original_key) {
          const bucket = await getBucket()
          const object = await bucket.get(row.original_key)
          if (!object) throw new HttpError(404, 'The original file is missing. Please contact support.')
          body = object.body
          contentType = object.httpMetadata?.contentType ?? contentType
          contentLength = String(object.size)
        } else if (typeof row.image_url === 'string' && row.image_url.startsWith('/api/media/')) {
          // Catalog items without a separate original fall back to their own public image in R2.
          // (Never fetch arbitrary URLs from here: that would be a server-side request forgery hole.)
          const bucket = await getBucket()
          const object = await bucket.get(`public/${row.image_url.slice('/api/media/'.length)}`)
          if (!object) throw new HttpError(404, 'The file is missing. Please contact support.')
          body = object.body
          contentType = object.httpMetadata?.contentType ?? contentType
          contentLength = String(object.size)
        } else {
          throw new HttpError(404, 'No file available for this item.')
        }

        // Claim a download slot atomically (check + insert in one statement) so parallel requests can't exceed the cap.
        const claimed = await queryOne<{ id: string }>(
          `INSERT INTO download_log (order_item_id, user_id, ip_address)
           SELECT $1, $2, $3 WHERE (SELECT count(*) FROM download_log WHERE order_item_id = $1) < $4
           RETURNING id`,
          [itemId, user.id, clientIp(request), MAX_DOWNLOADS_PER_ITEM],
        )
        if (!claimed) {
          await body?.cancel().catch(() => {})
          throw new HttpError(429, 'Download limit reached for this item. Please contact support.', 'download_limit')
        }

        const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : contentType.includes('tiff') ? 'tif' : 'jpg'
        const filename = `${String(row.title ?? 'photo').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 80) || 'photo'}.${ext}`
        return new Response(body, {
          headers: {
            'content-type': contentType,
            ...(contentLength ? { 'content-length': contentLength } : {}),
            'content-disposition': `attachment; filename="${filename}"`,
            'cache-control': 'private, no-store',
            'x-content-type-options': 'nosniff',
          },
        })
      }, { limiter: 'strict' }),
    },
  },
})
