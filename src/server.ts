// Cloudflare Worker entry point.
//
// `@tanstack/react-start/server-entry` is TanStack Start's own default server entry.
// Importing it (rather than hand-rolling one) avoids a bug where the client hydration
// script falls back to a dev-only path that 404s in production. We wrap it only to add
// security headers (and a noindex header for private pages) to every response.
import { AsyncLocalStorage } from 'node:async_hooks'
import handler from '@tanstack/react-start/server-entry'

/** Browser sign-in talks to Supabase Auth, so the page's CSP must allow that one origin. */
const SUPABASE = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.match(/^https?:\/\/[^/]+/)?.[0] ?? ''

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  // TanStack Start inlines a small bootstrap script and JSON-LD blocks, so inline scripts are allowed.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' ${SUPABASE}`.trim(),
  "upgrade-insecure-requests",
].join('; ')

const SECURITY_HEADERS: Record<string, string> = {
  'content-security-policy': CSP,
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'cross-origin-opener-policy': 'same-origin',
}

/** Pages Google should never list. A header works even for pages Google is not allowed to crawl. */
const PRIVATE_PREFIXES = ['/account', '/admin', '/checkout', '/signin', '/signup', '/reset-password', '/wishlist']

function isPrivate(pathname: string): boolean {
  if (PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return true
  // JSON API responses are not pages. Watermarked photo previews (/api/media/*) stay indexable for Google Images.
  return pathname.startsWith('/api/') && !pathname.startsWith('/api/media/')
}

/** The browser request currently being served, so internal calls can keep the visitor's IP for rate limiting. */
const incoming = new AsyncLocalStorage<Request>()

/**
 * Server-rendered pages load their data from our own /api routes (see src/lib/api.ts). A Worker cannot
 * fetch its own public address (Cloudflare answers 404), so those calls are handed straight to this
 * same handler in-process instead of going out over the network.
 */
;(globalThis as any).__photolabSelfFetch = (request: Request): Promise<Response> => {
  const headers = new Headers(request.headers)
  const ip = incoming.getStore()?.headers.get('cf-connecting-ip')
  if (ip) headers.set('cf-connecting-ip', ip)
  return (handler as any).fetch(new Request(request, { headers }))
}

export default {
  async fetch(request: Request, ...rest: unknown[]): Promise<Response> {
    const res: Response = await incoming.run(request, () => (handler as any).fetch(request, ...rest))
    // Responses from fetch() can be immutable, so copy before adding headers.
    const out = new Response(res.body, res)
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v)
    if (isPrivate(new URL(request.url).pathname)) out.headers.set('x-robots-tag', 'noindex, nofollow')
    return out
  },
}
