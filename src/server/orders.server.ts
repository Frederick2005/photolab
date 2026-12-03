import { query } from './db.server'

/** Order lines for the account page. Falls back to the purchase-time snapshot if a photo was later deleted. */
export const ITEM_SELECT = `
  SELECT oi.id, oi.order_id, oi.photo_id, oi.product_type, oi.license, oi.quantity,
         oi.unit_price::float8 AS unit_price, oi.total_price::float8 AS total_price,
         oi.frame_name, oi.size_label,
         json_build_object(
           'title', coalesce(p.title, oi.title),
           'image_url', coalesce(p.image_url, oi.thumb_url),
           'thumb_url', coalesce(p.thumb_url, oi.thumb_url),
           'photographer', coalesce(p.photographer, oi.photographer),
           'slug', p.slug) AS photos
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    LEFT JOIN photos p ON p.id = oi.photo_id`

export const ORDER_COLS = `o.id, o.order_number, o.status, o.currency, o.subtotal::float8 AS subtotal, o.tax::float8 AS tax,
  o.shipping::float8 AS shipping, o.total::float8 AS total, o.payment_provider, o.paid_at, o.shipping_address, o.created_at`

export function itemsForOrder(userId: string, orderId: string) {
  return query(`${ITEM_SELECT} WHERE o.user_id = $1 AND oi.order_id = $2 ORDER BY oi.title`, [userId, orderId])
}

export const PAID_STATUSES = ['paid', 'shipped', 'delivered']
