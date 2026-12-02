import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'

const SELECT_ITEMS = `
  SELECT w.id, w.photo_id,
         json_build_object('slug', p.slug, 'title', p.title, 'photographer', p.photographer,
           'image_url', p.image_url, 'thumb_url', p.thumb_url,
           'price_digital', p.price_digital::float8, 'price_print', p.price_print::float8,
           'orientation', p.orientation) AS photos
    FROM wishlist_items w JOIN photos p ON p.id = w.photo_id`

export const Route = createFileRoute('/api/wishlist/')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        const user = await requireUser(request)
        const items = await query(`${SELECT_ITEMS} WHERE w.user_id = $1 ORDER BY w.created_at DESC`, [user.id])
        return json({ items })
      }, { limiter: 'strict' }),
      POST: handler(async ({ request }) => {
        const user = await requireUser(request)
        const { photoId } = await readJson(request, z.object({ photoId: z.string().uuid() }))
        const exists = await query(`SELECT 1 FROM photos WHERE id = $1 AND is_published`, [photoId])
        if (exists.length === 0) throw new HttpError(404, 'Photo not found')
        await query(`INSERT INTO wishlist_items (user_id, photo_id) VALUES ($1, $2) ON CONFLICT (user_id, photo_id) DO NOTHING`, [user.id, photoId])
        const [item] = await query(`${SELECT_ITEMS} WHERE w.user_id = $1 AND w.photo_id = $2`, [user.id, photoId])
        return json({ item })
      }, { limiter: 'strict' }),
    },
  },
})
