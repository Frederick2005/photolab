import { createFileRoute } from '@tanstack/react-router'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { query, transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { buildInsert, audit } from '@/server/sql.server'
import { journalSchema } from '@/server/content-schema.server'
import { slugify } from '@/server/photo-schema.server'

export const Route = createFileRoute('/api/admin/journal/')({
  server: {
    handlers: {
      POST: handler(async ({ request }) => {
        const admin = await requireAdmin(request)
        const input = await readJson(request, journalSchema)
        const id = crypto.randomUUID()
        const slug = input.slug ?? (slugify(input.title) || id.slice(0, 8))
        const insert = buildInsert('journal_posts', { ...input, id, slug, published_at: input.published ? new Date().toISOString() : null })
        try {
          await transaction(async (q) => {
            await q(insert.text, insert.values)
            await audit(q, admin.id, 'journal.create', 'journal', id, { name: input.title })
          })
        } catch (err: any) {
          if (err?.code === '23505') throw new HttpError(409, 'That URL slug is already used. Choose another.')
          throw err
        }
        return json({ id, slug }, { status: 201 })
      }, { limiter: 'strict' }),

      GET: handler(async ({ request }) => {
        await requireAdmin(request)
        const items = await query(
          `SELECT id, slug, title, excerpt, cover_url, category, author, published, published_at, created_at FROM journal_posts ORDER BY created_at DESC LIMIT 200`,
        )
        return json({ items })
      }, { limiter: 'strict' }),

    },
  },
})
