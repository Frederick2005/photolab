import { createRemoteJWKSet, jwtVerify } from 'jose'
import { env } from './env.server'
import { HttpError } from './http.server'
import { queryOne } from './db.server'

export type AuthUser = {
  id: string
  email: string
  name: string
  isAdmin: boolean
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null
let jwksUrl = ''

function keySet() {
  const url = `${env.supabaseUrl}/auth/v1/.well-known/jwks.json`
  if (!jwks || jwksUrl !== url) {
    jwks = createRemoteJWKSet(new URL(url), { cooldownDuration: 30_000 })
    jwksUrl = url
  }
  return jwks
}

/** Verifies a Supabase access token and returns the user id (`sub`), or null if it is not valid. */
async function verifyToken(token: string): Promise<string | null> {
  const options = { issuer: `${env.supabaseUrl}/auth/v1`, audience: 'authenticated' }
  try {
    const { payload } = env.supabaseJwtSecret
      ? await jwtVerify(token, new TextEncoder().encode(env.supabaseJwtSecret), { ...options, algorithms: ['HS256'] })
      : await jwtVerify(token, keySet(), { ...options, algorithms: ['ES256', 'RS256'] })
    if (payload.role !== 'authenticated') return null
    return payload.sub ?? null
  } catch {
    return null
  }
}

/**
 * Resolves the signed-in user from `Authorization: Bearer <Supabase access token>`.
 * The signature is checked against this project's own signing keys, then the user is
 * re-read from `public.profiles` so bans and role changes take effect immediately
 * instead of waiting for the token (1 hour by default) to expire.
 */
export async function getUser(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get('authorization')
  if (!header || !header.startsWith('Bearer ')) return null

  const sub = await verifyToken(header.slice(7))
  if (!sub) return null

  const user = await queryOne<{ id: string; email: string | null; name: string | null; role: string | null; banned: boolean | null }>(
    `SELECT id, email, name, role, banned FROM public.profiles WHERE id = $1`,
    [sub],
  )
  if (!user || user.banned) return null

  return {
    id: user.id,
    email: user.email ?? '',
    name: user.name ?? '',
    isAdmin: (user.role ?? '').split(',').map((r) => r.trim()).includes('admin'),
  }
}

export async function requireUser(request: Request): Promise<AuthUser> {
  const user = await getUser(request)
  if (!user) throw new HttpError(401, 'Please sign in to continue.', 'unauthenticated')
  return user
}

export async function requireAdmin(request: Request): Promise<AuthUser> {
  const user = await requireUser(request)
  if (!user.isAdmin) throw new HttpError(403, 'Admin access required.', 'forbidden')
  return user
}
