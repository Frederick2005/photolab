import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { query } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'

export const Route = createFileRoute('/api/admin/messages/$id')({
  server: {
    handlers: {
      PATCH: handler(async ({ request, params }) => {
        await requireAdmin(request)
        const id = z.string().uuid().parse(params.id)
        const { status } = await readJson(request, z.object({ status: z.enum(['new', 'read', 'replied', 'archived']) }))
        const rows = await query(`UPDATE contact_submissions SET status = $2 WHERE id = $1 RETURNING id`, [id, status])
        if (rows.length === 0) throw new HttpError(404, 'Message not found')
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
