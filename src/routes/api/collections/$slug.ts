import { createFileRoute } from '@tanstack/react-router'
import { handler, json, HttpError } from '@/server/http.server'
import { query, queryOne, PHOTO_COLS } from '@/server/db.server'

export const Route = createFileRoute('/api/collections/$slug')({
  server: {
    handlers: {
      GET: handler(async ({ params }) => {
        const collection = await queryOne<any>(`SELECT * FROM collections WHERE slug = $1`, [params.slug])
        if (!collection) throw new HttpError(404, 'Collection not found')
        const photos = await query(
          // PHOTO_COLS has no names in common with photo_collections, so no table prefixes are needed.
          `SELECT ${PHOTO_COLS}
             FROM photos JOIN photo_collections pc ON pc.photo_id = photos.id
            WHERE pc.collection_id = $1 AND is_published
            ORDER BY pc.sort_order, photos.created_at DESC`,
          [collection.id],
        )
        return json({ collection, photos }, { cache: 'public' })
      }),
    },
  },
})
