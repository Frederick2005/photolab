import { HttpError } from './http.server'
import { getBinding } from './bindings.server'
import { env } from './env.server'

/** The small slice of the bucket API the app uses (the shape of a Cloudflare R2 bucket). */
export interface R2ObjectBody {
  body: ReadableStream
  size: number
  httpEtag: string
  httpMetadata?: { contentType?: string }
}
export interface R2BucketLike {
  put(
    key: string,
    value: ArrayBuffer | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>
  get(key: string): Promise<R2ObjectBody | null>
  delete(keys: string | string[]): Promise<void>
}

const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/')

/**
 * Photo storage on Supabase Storage (a PRIVATE bucket, default name `photos`). Only this server code
 * reads and writes it, using the project's secret key, which never reaches the browser. Public display
 * images are served through /api/media/*; originals are only handed out after a verified purchase.
 */
function supabaseBucket(secretKey: string): R2BucketLike {
  const bucket = env.storageBucket
  const root = `${env.supabaseUrl}/storage/v1/object/${bucket}`
  const auth = { apikey: secretKey, authorization: `Bearer ${secretKey}` }

  return {
    async put(key, value, options) {
      const body = typeof value === 'string' || value instanceof ArrayBuffer ? value : await new Response(value).arrayBuffer()
      const res = await fetch(`${root}/${encodeKey(key)}`, {
        method: 'POST',
        headers: {
          ...auth,
          'content-type': options?.httpMetadata?.contentType ?? 'application/octet-stream',
          'cache-control': options?.httpMetadata?.cacheControl ?? 'max-age=31536000',
          'x-upsert': 'true',
        },
        body,
      })
      if (!res.ok) {
        console.error('[storage] upload failed', res.status, (await res.text()).slice(0, 300))
        throw new HttpError(502, 'Could not store the file. Please try again.', 'storage_error')
      }
    },

    async get(key) {
      const res = await fetch(`${root}/${encodeKey(key)}`, { headers: auth })
      // Supabase answers 400 or 404 for a missing object, depending on the version.
      if (res.status === 404 || res.status === 400) return null
      if (!res.ok || !res.body) {
        console.error('[storage] read failed', res.status)
        throw new HttpError(502, 'Could not read the file.', 'storage_error')
      }
      return {
        body: res.body,
        size: Number(res.headers.get('content-length') ?? 0),
        httpEtag: res.headers.get('etag') ?? '',
        httpMetadata: { contentType: res.headers.get('content-type') ?? undefined },
      }
    },

    async delete(keys) {
      const prefixes = Array.isArray(keys) ? keys : [keys]
      if (prefixes.length === 0) return
      const res = await fetch(`${env.supabaseUrl}/storage/v1/object/${bucket}`, {
        method: 'DELETE',
        headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ prefixes }),
      })
      if (!res.ok) {
        console.error('[storage] delete failed', res.status, (await res.text()).slice(0, 300))
        throw new HttpError(502, 'Could not delete the file.', 'storage_error')
      }
    },
  }
}

/**
 * Picks the storage backend. A Cloudflare R2 binding named `PHOTOS` wins if one exists (so R2 can be
 * switched on later with no code change); otherwise Supabase Storage is used.
 */
export async function getBucket(): Promise<R2BucketLike> {
  const r2 = await getBinding<R2BucketLike>('PHOTOS')
  if (r2) return r2
  const secretKey = env.supabaseSecretKey
  if (secretKey) return supabaseBucket(secretKey)
  throw new HttpError(503, 'File storage is not configured yet.', 'storage_unavailable')
}

/** Layout: public display images are served via /api/media/*, originals are never public. */
export const publicKey = (photoId: string, name: string) => `public/${photoId}/${name}`
export const originalKey = (photoId: string, name: string) => `originals/${photoId}/${name}`
export const mediaUrl = (key: string) => `/api/media/${key.replace(/^public\//, '')}`
