import { createFileRoute } from '@tanstack/react-router'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { query, transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { buildInsert, audit } from '@/server/sql.server'
import { photoCreateSchema, slugify } from '@/server/photo-schema.server'

export const Route = createFileRoute('/api/admin/photos/')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        await requireAdmin(request)
        // Admins see drafts too, and whether a private original exists — but never the key itself.
        const items = await query(
          `SELECT id, slug, title, photographer, image_url, thumb_url, price_digital::float8 AS price_digital,
                  price_print::float8 AS price_print, is_featured, is_bestseller, is_limited, is_published,
                  edition_size, edition_sold, view_count, like_count, created_at, (original_key IS NOT NULL) AS has_original
             FROM photos ORDER BY created_at DESC LIMIT 200`,
        )
        return json({ items })
      }, { limiter: 'strict' }),

      POST: handler(async ({ request }) => {
        const admin = await requireAdmin(request)
        const { category_id, collection_id, id: givenId, ...fields } = await readJson(request, photoCreateSchema)
        const id = givenId ?? crypto.randomUUID()
        if (fields.original_key && !fields.original_key.startsWith(`originals/${id}/`)) throw new HttpError(400, 'Original file does not belong to this photo.')
        const slug = fields.slug ?? `${slugify(fields.title)}-${id.slice(0, 6)}`
        const insert = buildInsert('photos', { ...fields, id, slug })

        try {
          await transaction(async (q) => {
            await q(insert.text, insert.values)
            if (category_id) await q(`INSERT INTO photo_categories (photo_id, category_id) VALUES ($1, $2)`, [id, category_id])
            if (collection_id) await q(`INSERT INTO photo_collections (photo_id, collection_id) VALUES ($1, $2)`, [id, collection_id])
            await audit(q, admin.id, 'photo.create', 'photo', id, { title: fields.title })
          })
        } catch (err: any) {
          if (err?.code === '23505') throw new HttpError(409, 'A photo with that slug already exists.')
          if (err?.code === '23503') throw new HttpError(400, 'Unknown category or collection.')
          throw err
        }
        return json({ id, slug }, { status: 201 })
      }, { limiter: 'strict' }),
    },
  },
})
