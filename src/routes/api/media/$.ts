import { createFileRoute } from '@tanstack/react-router'
import { handler, HttpError } from '@/server/http.server'
import { getBucket } from '@/server/storage.server'

export const Route = createFileRoute('/api/media/$')({
  server: {
    handlers: {
      // Serves PUBLIC display images from R2. Only keys under `public/` are
      // reachable — `originals/` (paid, full-resolution files) can never be
      // requested through this route.
      GET: handler(async ({ params }) => {
        const rest: string = params._splat ?? ''
        if (!rest || rest.includes('..') || rest.startsWith('/')) throw new HttpError(400, 'Bad path')
        const bucket = await getBucket()
        const object = await bucket.get(`public/${rest}`)
        if (!object) throw new HttpError(404, 'Not found')
        return new Response(object.body, {
          headers: {
            'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
            'cache-control': 'public, max-age=31536000, immutable',
            etag: object.httpEtag,
            'x-content-type-options': 'nosniff',
          },
        })
      }),
    },
  },
})
