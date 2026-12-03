import { getBinding } from './bindings.server'

let warned = false
type Limiter = { limit(opts: { key: string }): Promise<{ success: boolean }> }

/** 'public' = general API traffic; 'strict' = anything that writes, spends money or is easy to abuse. */
export type LimitKind = 'public' | 'strict'

const BINDING: Record<LimitKind, string> = { public: 'RL_PUBLIC', strict: 'RL_STRICT' }

/**
 * Returns false when the caller is over the limit. Limits are configured in
 * wrangler.jsonc ("ratelimits"). If the binding is missing (local dev) or the
 * limiter itself errors, we allow the request rather than take the site down.
 */
export async function withinRateLimit(kind: LimitKind, key: string): Promise<boolean> {
  try {
    const limiter = await getBinding<Limiter>(BINDING[kind])
    if (!limiter) {
      if (import.meta.env.PROD && !warned) {
        warned = true
        console.error('[ratelimit] binding', BINDING[kind], 'is missing in production: rate limiting is OFF. Check wrangler.jsonc "ratelimits".')
      }
      return true
    }
    const { success } = await limiter.limit({ key: `${kind}:${key}` })
    return success
  } catch (err) {
    console.error('[ratelimit] limiter error, allowing request', err)
    return true
  }
}
