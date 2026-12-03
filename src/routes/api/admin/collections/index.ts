import { createFileRoute } from '@tanstack/react-router'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { buildInsert, audit } from '@/server/sql.server'
import { collectionSchema } from '@/server/content-schema.server'
import { slugify } from '@/server/photo-schema.server'

export const Route = createFileRoute('/api/admin/collections/')({
  server: {
    handlers: {
      POST: handler(async ({ request }) => {
        const admin = await requireAdmin(request)
        const input = await readJson(request, collectionSchema)
        const id = crypto.randomUUID()
        const slug = input.slug ?? (slugify(input.name) || id.slice(0, 8))
        const insert = buildInsert('collections', { ...input, id, slug })
        try {
          await transaction(async (q) => {
            await q(insert.text, insert.values)
            await audit(q, admin.id, 'collection.create', 'collection', id, { name: input.name })
          })
        } catch (err: any) {
          if (err?.code === '23505') throw new HttpError(409, 'That URL slug is already used. Choose another.')
          throw err
        }
        return json({ id, slug }, { status: 201 })
      }, { limiter: 'strict' }),
    },
  },
})
