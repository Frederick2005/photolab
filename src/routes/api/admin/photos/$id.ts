import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { queryOne, transaction } from '@/server/db.server'
import { requireAdmin } from '@/server/auth.server'
import { buildUpdate, audit } from '@/server/sql.server'
import { photoUpdateSchema } from '@/server/photo-schema.server'
import { getBucket } from '@/server/storage.server'

const idSchema = z.string().uuid('Invalid photo id')

/** R2 keys behind a photo, so deleting a photo also removes its files. */
function fileKeys(photo: { image_url?: string | null; thumb_url?: string | null; medium_url?: string | null; original_key?: string | null }) {
  const keys: string[] = []
  for (const url of [photo.image_url, photo.thumb_url, photo.medium_url]) {
    if (url?.startsWith('/api/media/')) keys.push(`public/${url.slice('/api/media/'.length)}`)
  }
  if (photo.original_key) keys.push(photo.original_key)
  return keys
}

export const Route = createFileRoute('/api/admin/photos/$id')({
  server: {
    handlers: {
      // Everything the edit form needs, including drafts and the photo's current category/collection.
      GET: handler(async ({ request, params }) => {
        await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const photo = await queryOne<any>(
          `SELECT id, slug, title, description, photographer, image_url, thumb_url, width, height, orientation, camera, lens, iso,
                  shutter_speed, aperture, focal_length, taken_at::text AS taken_at, location, country, price_digital::float8 AS price_digital,
                  price_print::float8 AS price_print, is_featured, is_bestseller, is_limited, edition_size, edition_sold,
                  print_available, download_available, is_published, alt_text, tags, copyright, (original_key IS NOT NULL) AS has_original,
                  (SELECT category_id FROM photo_categories WHERE photo_id = photos.id LIMIT 1) AS category_id,
                  (SELECT collection_id FROM photo_collections WHERE photo_id = photos.id LIMIT 1) AS collection_id
             FROM photos WHERE id = $1`,
          [id],
        )
        if (!photo) throw new HttpError(404, 'Photo not found')
        return json({ photo })
      }, { limiter: 'strict' }),

      PATCH: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const { category_id, collection_id, id: _ignored, ...fields } = await readJson(request, photoUpdateSchema)
        if (fields.original_key && !fields.original_key.startsWith(`originals/${id}/`)) throw new HttpError(400, 'Original file does not belong to this photo.')
        const update = buildUpdate('photos', id, fields)

        try {
          await transaction(async (q) => {
            if (update) {
              const rows = await q(update.text, update.values)
              if (rows.length === 0) throw new HttpError(404, 'Photo not found')
            }
            if (category_id !== undefined) {
              await q(`DELETE FROM photo_categories WHERE photo_id = $1`, [id])
              if (category_id) await q(`INSERT INTO photo_categories (photo_id, category_id) VALUES ($1, $2)`, [id, category_id])
            }
            if (collection_id !== undefined) {
              await q(`DELETE FROM photo_collections WHERE photo_id = $1`, [id])
              if (collection_id) await q(`INSERT INTO photo_collections (photo_id, collection_id) VALUES ($1, $2)`, [id, collection_id])
            }
            await audit(q, admin.id, 'photo.update', 'photo', id, { fields: Object.keys(fields) })
          })
        } catch (err: any) {
          if (err?.code === '23505') throw new HttpError(409, 'A photo with that slug already exists.')
          if (err?.code === '23514') throw new HttpError(400, 'Value rejected (check edition size is not below copies already sold).')
          throw err
        }
        return json({ ok: true })
      }, { limiter: 'strict' }),

      DELETE: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const photo = await queryOne<any>(`SELECT title, image_url, thumb_url, medium_url, original_key FROM photos WHERE id = $1`, [id])
        if (!photo) throw new HttpError(404, 'Photo not found')

        // A photo someone has bought keeps its files (they still need to download it): hide it instead of deleting.
        const sold = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM order_items WHERE photo_id = $1`, [id])
        if ((sold?.n ?? 0) > 0) {
          await transaction(async (q) => {
            await q(`UPDATE photos SET is_published = false, is_featured = false WHERE id = $1`, [id])
            await audit(q, admin.id, 'photo.unpublish_instead_of_delete', 'photo', id, { title: photo.title, order_lines: sold!.n })
          })
          return json({ ok: true, unpublished: true, message: 'This photo has been bought, so it was hidden from the site instead of deleted.' })
        }

        await transaction(async (q) => {
          await q(`DELETE FROM photos WHERE id = $1`, [id])
          await audit(q, admin.id, 'photo.delete', 'photo', id, { title: photo.title })
        })

        try {
          const keys = fileKeys(photo)
          if (keys.length) await (await getBucket()).delete(keys)
        } catch (err) {
          console.error('[admin] photo deleted but file cleanup failed', err) // orphaned files are harmless
        }
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
