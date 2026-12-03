import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireUser } from '@/server/auth.server'

export const Route = createFileRoute('/api/wishlist/$photoId')({
  server: {
    handlers: {
      DELETE: handler(async ({ request, params }) => {
        const user = await requireUser(request)
        // Scoped by user_id: you can only ever remove your own wishlist rows.
        await query(`DELETE FROM wishlist_items WHERE user_id = $1 AND photo_id::text = $2`, [user.id, params.photoId])
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
