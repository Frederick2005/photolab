import { createFileRoute } from '@tanstack/react-router'
import { handler, json, HttpError } from '@/server/http.server'
import { requireAdmin } from '@/server/auth.server'
import { getBucket, publicKey, originalKey, mediaUrl } from '@/server/storage.server'

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/tiff': 'tif' }
const MAX_DISPLAY = 10 * 1024 * 1024
const MAX_ORIGINAL = 40 * 1024 * 1024

/** Identify the real format from the file's first bytes; the browser-declared MIME type is attacker-controlled. */
function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png'
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp'
  const tiffLE = b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0x00
  const tiffBE = b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a
  if (tiffLE || tiffBE) return 'image/tiff'
  return null
}

type Checked = { bytes: ArrayBuffer; type: string }

async function pick(form: FormData, name: string, max: number, publicImage: boolean): Promise<Checked | null> {
  const file = form.get(name)
  if (!(file instanceof File) || file.size === 0) return null
  if (file.size > max) throw new HttpError(413, `"${name}" is too large (max ${Math.round(max / 1024 / 1024)} MB).`)
  const bytes = await file.arrayBuffer()
  const type = sniff(new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)))
  if (!type || (publicImage && type === 'image/tiff')) {
    throw new HttpError(400, `"${name}" must be a ${publicImage ? 'JPEG, PNG or WebP' : 'JPEG, PNG, WebP or TIFF'} image.`)
  }
  return { bytes, type }
}

export const Route = createFileRoute('/api/admin/upload')({
  server: {
    handlers: {
      // multipart/form-data: `display` (required, shown on the site), `thumb` (optional), `original` (optional, paid full-res).
      POST: handler(async ({ request }) => {
        await requireAdmin(request)
        if (Number(request.headers.get('content-length') ?? 0) > MAX_DISPLAY * 2 + MAX_ORIGINAL + 1024 * 1024) {
          throw new HttpError(413, 'Upload is too large.')
        }
        const form = await request.formData().catch(() => {
          throw new HttpError(400, 'Expected a multipart form upload.')
        })
        const existingId = form.get('photoId')
        const display = await pick(form, 'display', MAX_DISPLAY, true)
        const thumb = await pick(form, 'thumb', MAX_DISPLAY, true)
        const original = await pick(form, 'original', MAX_ORIGINAL, false)
        // `photoId` lets the admin attach/replace the paid full-resolution file of a photo that already exists.
        if (typeof existingId === 'string' && existingId) {
          if (!/^[0-9a-f-]{36}$/.test(existingId)) throw new HttpError(400, 'Invalid photo id.')
          if (!original || display || thumb) throw new HttpError(400, 'Send only the original file when updating an existing photo.')
        } else if (!display) {
          throw new HttpError(400, 'A display image is required.')
        }

        const bucket = await getBucket()
        const photoId = typeof existingId === 'string' && existingId ? existingId : crypto.randomUUID()
        const cache = 'public, max-age=31536000, immutable'

        let displayKey: string | null = null
        if (display) {
          displayKey = publicKey(photoId, `display.${TYPES[display.type]}`)
          await bucket.put(displayKey, display.bytes, { httpMetadata: { contentType: display.type, cacheControl: cache } })
        }

        let thumbUrl: string | null = null
        if (thumb) {
          const key = publicKey(photoId, `thumb.${TYPES[thumb.type]}`)
          await bucket.put(key, thumb.bytes, { httpMetadata: { contentType: thumb.type, cacheControl: cache } })
          thumbUrl = mediaUrl(key)
        }

        let origKey: string | null = null
        if (original) {
          origKey = originalKey(photoId, `original.${TYPES[original.type]}`)
          // Private: no public route can ever read `originals/`.
          await bucket.put(origKey, original.bytes, { httpMetadata: { contentType: original.type } })
        }

        return json({ photoId, image_url: displayKey ? mediaUrl(displayKey) : null, thumb_url: thumbUrl ?? (displayKey ? mediaUrl(displayKey) : null), original_key: origKey }, { status: 201 })
      }, { limiter: 'strict' }),
    },
  },
})
