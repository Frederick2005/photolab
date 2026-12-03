import { ZodError, type ZodTypeAny, type z } from 'zod'
import { env } from './env.server'
import { withinRateLimit, type LimitKind } from './ratelimit.server'

/** An error that is safe to show to the client. Anything else becomes a generic 500. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message)
  }
}

type JsonOpts = {
  status?: number
  /** 'public' lets the Cloudflare CDN cache catalog reads. Default is never cache. */
  cache?: 'public' | 'none'
  headers?: Record<string, string>
}

export function json(data: unknown, opts: JsonOpts = {}): Response {
  const cacheControl =
    opts.cache === 'public'
      ? 'public, max-age=30, s-maxage=120, stale-while-revalidate=600'
      : 'private, no-store'
  return new Response(JSON.stringify(data), {
    status: opts.status ?? 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cacheControl,
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      ...opts.headers,
    },
  })
}

/** Default cap for JSON bodies. Real requests here are a few KB; this keeps abusive payloads out of memory and the validator. */
export const MAX_JSON_BYTES = 64 * 1024

/**
 * Reads the body while counting bytes and aborts as soon as the cap is exceeded.
 * (Checking the Content-Length header alone is not enough: chunked requests omit it.)
 */
export async function readBodyText(request: Request, maxBytes = MAX_JSON_BYTES): Promise<string> {
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > maxBytes) throw new HttpError(413, 'Request body too large')
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => {})
      throw new HttpError(413, 'Request body too large')
    }
    chunks.push(value)
  }
  const all = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    all.set(c, offset)
    offset += c.byteLength
  }
  return new TextDecoder().decode(all)
}

export function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON')
  }
}

export async function readJson<S extends ZodTypeAny>(request: Request, schema: S, maxBytes = MAX_JSON_BYTES): Promise<z.infer<S>> {
  const type = (request.headers.get('content-type') ?? '').toLowerCase()
  if (!type.includes('application/json')) throw new HttpError(415, 'Content-Type must be application/json')
  return schema.parse(parseJsonText(await readBodyText(request, maxBytes)))
}

export function readQuery<S extends ZodTypeAny>(request: Request, schema: S): z.infer<S> {
  return schema.parse(Object.fromEntries(new URL(request.url).searchParams))
}

export function clientIp(request: Request): string {
  // cf-connecting-ip is set by Cloudflare and cannot be forged by the client.
  return request.headers.get('cf-connecting-ip') ?? 'unknown'
}

/** Rate-limit key: IPv6 clients are grouped by /64 (one household/device can own billions of addresses). */
export function rateKey(request: Request): string {
  const ip = clientIp(request)
  if (!ip.includes(':')) return ip
  const groups = ip.split('::')[0].split(':')
  return groups.slice(0, 4).join(':') + '::/64'
}

/**
 * Defence in depth against cross-site request forgery. Our APIs authenticate with
 * an Authorization header (not cookies), which a malicious site cannot attach, but
 * we also refuse state-changing requests that a browser says came from another origin.
 */
function assertSameOrigin(request: Request) {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') return
  const origin = request.headers.get('origin')
  if (!origin) return // not a browser (curl, server-to-server); browsers always send Origin on cross-site writes
  const allowed = new Set([new URL(request.url).origin, env.siteUrl].filter(Boolean))
  if (!allowed.has(origin)) throw new HttpError(403, 'Cross-origin request blocked')
}

type Ctx = { request: Request; params: any }
type HandlerOpts = {
  /** 'public' (default) or 'strict' per-IP rate limit; 'none' for trusted callers such as the payment webhook. */
  limiter?: LimitKind | 'none'
  /** Only the payment webhook (server-to-server) opts in. */
  crossOrigin?: boolean
}

/**
 * Wraps a route handler: same-origin guard, rate limiting, and turns thrown
 * HttpError / validation errors into clean JSON responses while hiding internal
 * errors from the client.
 */
export function handler(fn: (ctx: Ctx) => Promise<Response | unknown> | Response | unknown, opts: HandlerOpts = {}) {
  return async (ctx: Ctx): Promise<Response> => {
    try {
      if (!opts.crossOrigin) assertSameOrigin(ctx.request)
      if (opts.limiter !== 'none') {
        const kind = opts.limiter ?? 'public'
        if (!(await withinRateLimit(kind, rateKey(ctx.request)))) {
          return json({ error: 'Too many requests. Please slow down and try again shortly.' }, { status: 429, headers: { 'retry-after': '30' } })
        }
      }
      const result = await fn(ctx)
      return result instanceof Response ? result : json(result)
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message, code: err.code }, { status: err.status })
      if (err instanceof ZodError) {
        return json(
          { error: err.issues[0]?.message ?? 'Invalid input', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) },
          { status: 400 },
        )
      }
      console.error('[api] unhandled error', err)
      return json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
    }
  }
}
