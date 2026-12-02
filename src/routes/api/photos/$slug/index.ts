import { createFileRoute } from '@tanstack/react-router'
import { handler, json, HttpError } from '@/server/http.server'
import { query, queryOne, PHOTO_COLS, FRAME_COLS, SIZE_COLS } from '@/server/db.server'

export const Route = createFileRoute('/api/photos/$slug/')({
  server: {
    handlers: {
      GET: handler(async ({ params }) => {
        const photo = await queryOne<any>(`SELECT ${PHOTO_COLS} FROM photos WHERE slug = $1 AND is_published`, [params.slug])
        if (!photo) throw new HttpError(404, 'Photo not found')

        const [frames, sizes, licenses, related] = await Promise.all([
          query(`SELECT ${FRAME_COLS} FROM frames WHERE is_active ORDER BY sort_order`),
          query(`SELECT ${SIZE_COLS} FROM print_sizes WHERE is_active ORDER BY sort_order`),
          query(`SELECT slug, name, description, price_modifier::float8 AS price_modifier FROM license_options WHERE is_active ORDER BY sort_order`),
          // Same-tag photos first, then newest — one query instead of two.
          query(
            `SELECT ${PHOTO_COLS} FROM photos
              WHERE is_published AND id <> $1
              ORDER BY (tags && $2::text[]) DESC, created_at DESC LIMIT 6`,
            [photo.id, photo.tags ?? []],
          ),
        ])
        return json({ photo, frames, sizes, licenses, related }, { cache: 'public' })
      }),
    },
  },
})
