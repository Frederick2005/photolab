import { createFileRoute } from '@tanstack/react-router'
import { handler } from '@/server/http.server'
import { query } from '@/server/db.server'

export const Route = createFileRoute('/api/photos/$slug/view')({
  server: {
    handlers: {
      // Atomic counter bump (the old frontend never counted views at all).
      POST: handler(async ({ params }) => {
        await query(`UPDATE photos SET view_count = view_count + 1 WHERE slug = $1 AND is_published`, [params.slug])
        return new Response(null, { status: 204 })
      }, { limiter: 'strict' }),
    },
  },
})
