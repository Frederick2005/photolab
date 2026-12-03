import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { queryOne, transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { buildUpdate, audit } from '@/server/sql.server'
import { categorySchema } from '@/server/content-schema.server'

const idSchema = z.string().uuid('Invalid id')

export const Route = createFileRoute('/api/admin/categories/$id')({
  server: {
    handlers: {
      PATCH: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const input = await readJson(request, categorySchema.partial())
        const update = buildUpdate('categories', id, input)
        try {
          await transaction(async (q) => {
            if (update) {
              const rows = await q(update.text, update.values)
              if (rows.length === 0) throw new HttpError(404, 'Not found')
            }
            await audit(q, admin.id, 'category.update', 'category', id, { fields: Object.keys(input) })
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
          const rows = await q(`DELETE FROM categories WHERE id = $1 RETURNING id`, [id])
          if (rows.length === 0) throw new HttpError(404, 'Not found')
          await audit(q, admin.id, 'category.delete', 'category', id)
        })
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
