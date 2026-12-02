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
      PATCH: handler(async ({ request, params }) => {
        const admin = await requireAdmin(request)
        const id = idSchema.parse(params.id)
        const { category_id, collection_id, ...fields } = await readJson(request, photoUpdateSchema)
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

        // Past orders keep working: order_items snapshot the title/thumbnail and just lose the photo link.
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
