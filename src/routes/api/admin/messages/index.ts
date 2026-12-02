import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'

export const Route = createFileRoute('/api/admin/messages/')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        await requireAdmin(request)
        const items = await query(`SELECT * FROM contact_submissions ORDER BY created_at DESC LIMIT 100`)
        return json({ items })
      }, { limiter: 'strict' }),
    },
  },
})
