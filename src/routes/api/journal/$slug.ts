import { createFileRoute } from '@tanstack/react-router'
import { handler, json, HttpError } from '@/server/http.server'
import { queryOne } from '@/server/db.server'

export const Route = createFileRoute('/api/journal/$slug')({
  server: {
    handlers: {
      GET: handler(async ({ params }) => {
        const post = await queryOne(`SELECT * FROM journal_posts WHERE slug = $1 AND published`, [params.slug])
        if (!post) throw new HttpError(404, 'Post not found')
        return json({ post }, { cache: 'public' })
      }),
    },
  },
})
