import { createFileRoute } from '@tanstack/react-router'
import { handler } from '@/server/http.server'
import { env } from '@/server/env.server'

/** Served dynamically so the Sitemap line always carries the real, absolute site address. */
export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        const site = env.siteUrl || new URL(request.url).origin
        const body = [
          'User-agent: *',
          'Allow: /',
          // Watermarked previews may appear in Google Images; everything else under /api is data, not pages.
          'Allow: /api/media/',
          'Disallow: /api/',
          'Disallow: /admin',
          'Disallow: /account',
          'Disallow: /checkout',
          'Disallow: /signin',
          'Disallow: /signup',
          'Disallow: /reset-password',
          'Disallow: /wishlist',
          '',
          `Sitemap: ${site}/sitemap.xml`,
          '',
        ].join('\n')
        return new Response(body, {
          headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
        })
      }),
    },
  },
})
