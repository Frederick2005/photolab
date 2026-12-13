import { getAccessToken } from '@/lib/supabase'

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message)
  }
}

type Opts = { method?: string; body?: unknown; auth?: boolean; form?: FormData; signal?: AbortSignal }

/** Base URL for API calls. In the browser it is same-origin; during SSR it must be absolute. */
function base(): string {
  if (typeof window !== 'undefined') return ''
  return (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ?? (process.env.SITE_URL ?? 'http://localhost:3000')
}

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (opts.auth) {
    const token = await getAccessToken()
    if (!token) throw new ApiError(401, 'Please sign in to continue.', 'unauthenticated')
    headers.authorization = `Bearer ${token}`
  }
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) {
    headers['content-type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }
  const url = base() + path
  const init: RequestInit = { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, signal: opts.signal }
  // While a page is being rendered on the server, call our own API in-process (set up in src/server.ts):
  // a Worker cannot fetch its own public address. In the browser this is a normal fetch.
  const selfFetch =
    typeof window === 'undefined'
      ? ((globalThis as any).__photolabSelfFetch as ((r: Request) => Promise<Response>) | undefined)
      : undefined
  const res = selfFetch ? await selfFetch(new Request(url, init)) : await fetch(url, init)
  const text = await res.text()
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {}
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.code)
  return data as T
}

/** Same as api() but returns null for 404 instead of throwing (for "not found" pages). */
export async function apiOrNull<T = any>(path: string, opts: Opts = {}): Promise<T | null> {
  try {
    return await api<T>(path, opts)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}
