import { createAuthClient } from '@neondatabase/auth'

const url = import.meta.env.VITE_NEON_AUTH_URL as string | undefined

/** Neon Auth (managed Better Auth). Only constructed in the browser. */
export const authClient: any =
  typeof window !== 'undefined' && url ? createAuthClient(url) : null

/** Short-lived (15 min) JWT the API verifies. Cached until shortly before expiry. */
let cached: { token: string; exp: number } | null = null

export function clearTokenCache() {
  cached = null
}

export async function getAccessToken(): Promise<string | null> {
  if (!authClient) return null
  if (cached && cached.exp - 30_000 > Date.now()) return cached.token
  try {
    const res: any = await (authClient as any).token()
    const token: string | undefined = res?.data?.token
    if (!token) return null
    let exp = Date.now() + 10 * 60_000
    try {
      exp = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000
    } catch {}
    cached = { token, exp }
    return token
  } catch {
    return null
  }
}
