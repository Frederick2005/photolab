import { HttpError } from './http.server'
import { getBinding } from './bindings.server'

/** The small slice of the R2 bucket API we use (avoids needing Workers type packages). */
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

/** R2 is a Workers binding (`PHOTOS`, see wrangler.jsonc). */
export async function getBucket(): Promise<R2BucketLike> {
  const bucket = await getBinding<R2BucketLike>('PHOTOS')
  if (!bucket) {
    throw new HttpError(503, 'File storage is not available in this environment (run `npm run preview` or deploy).', 'storage_unavailable')
  }
  return bucket
}

/** Layout: public display images are served via /api/media/*, originals are never public. */
export const publicKey = (photoId: string, name: string) => `public/${photoId}/${name}`
export const originalKey = (photoId: string, name: string) => `originals/${photoId}/${name}`
export const mediaUrl = (key: string) => `/api/media/${key.replace(/^public\//, '')}`
