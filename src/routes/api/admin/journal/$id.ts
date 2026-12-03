import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { queryOne, transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { buildUpdate, audit } from '@/server/sql.server'
import { journalSchema } from '@/server/content-schema.server'

const idSchema = z.string().uuid('Invalid id')

export const Route = createFileRoute('/api/admin/journal/$id')({
  server: {
    handlers: {
      GET: handler(async ({ request, params }) => {
        await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const row = await queryOne(`SELECT * FROM journal_posts WHERE id = $1`, [id])
        if (!row) throw new HttpError(404, 'Not found')
        return json({ item: row })
      }, { limiter: 'strict' }),

      PATCH: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const input = await readJson(request, journalSchema.partial())
        const update = buildUpdate('journal_posts', id, input)
        try {
          await transaction(async (q) => {
            if (update) {
              const rows = await q(update.text, update.values)
              if (rows.length === 0) throw new HttpError(404, 'Not found')
            }
        if ((input as any).published === true) await q(`UPDATE journal_posts SET published_at = coalesce(published_at, now()) WHERE id = $1`, [id])
            await audit(q, admin.id, 'journal.update', 'journal', id, { fields: Object.keys(input) })
          })
        } catch (err: any) {
          if (err?.code === '23505') throw new HttpError(409, 'That URL slug is already used. Choose another.')
          throw err
        }
        return json({ ok: true })
      }, { limiter: 'strict' }),

      DELETE: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = idSchema.parse(params.id)
        await transaction(async (q) => {
          const rows = await q(`DELETE FROM journal_posts WHERE id = $1 RETURNING id`, [id])
          if (rows.length === 0) throw new HttpError(404, 'Not found')
          await audit(q, admin.id, 'journal.delete', 'journal', id)
        })
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
