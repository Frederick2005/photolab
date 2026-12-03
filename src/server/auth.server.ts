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
  const url = env.authJwksUrl
  if (!jwks || jwksUrl !== url) {
    jwks = createRemoteJWKSet(new URL(url), { cooldownDuration: 30_000 })
    jwksUrl = url
  }
  return jwks
}

/**
 * Resolves the signed-in user from `Authorization: Bearer <Neon Auth JWT>`.
 * The signature is checked against this project's own JWKS, then the user is
 * re-read from the database so banned users / role changes take effect
 * immediately instead of waiting for the 15-minute token to expire.
 */
export async function getUser(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get('authorization')
  if (!header || !header.startsWith('Bearer ')) return null

  let sub: string | undefined
  try {
    const { payload } = await jwtVerify(header.slice(7), keySet(), { algorithms: ['EdDSA'] })
    sub = payload.sub
  } catch {
    return null
  }
  if (!sub) return null

  const user = await queryOne<{ id: string; email: string; name: string; role: string | null; banned: boolean | null }>(
    `SELECT id, email, name, role, banned FROM neon_auth."user" WHERE id = $1`,
    [sub],
  )
  if (!user || user.banned) return null

  return {
    id: user.id,
    email: user.email,
    name: user.name,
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
