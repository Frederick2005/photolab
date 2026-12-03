/** Browser-side image preparation for the admin uploader: previews + thumbnails + metadata, so admins only pick one file. */

export type PreparedImage = {
  display: Blob
  thumb: Blob
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
  dominantColor: string
}

const DISPLAY_EDGE = 2000
const THUMB_EDGE = 640

function drawScaled(bitmap: ImageBitmap, maxEdge: number, watermark: string | null): HTMLCanvasElement {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, w, h)
  if (watermark) {
    // Subtle diagonal repeating text: discourages saving the free preview in place of buying.
    const size = Math.max(14, Math.round(Math.min(w, h) / 14))
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.rotate(-Math.PI / 6)
    ctx.font = `600 ${size}px sans-serif`
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.textAlign = 'center'
    const stepX = ctx.measureText(watermark).width + size * 2
    const stepY = size * 3.2
    const reach = Math.hypot(w, h)
    for (let y = -reach; y < reach; y += stepY) {
      for (let x = -reach; x < reach; x += stepX) {
        ctx.strokeText(watermark, x, y)
        ctx.fillText(watermark, x, y)
      }
    }
    ctx.restore()
  }
  return canvas
}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))), 'image/jpeg', quality))
}

function averageColor(bitmap: ImageBitmap): string {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const ctx = c.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
}

export async function prepareImages(file: File, watermark: string | null): Promise<PreparedImage> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('This image could not be read. Please use a JPEG, PNG or WebP file.')
  }
  try {
    const display = await toBlob(drawScaled(bitmap, DISPLAY_EDGE, watermark), 0.82)
    const thumb = await toBlob(drawScaled(bitmap, THUMB_EDGE, watermark), 0.78)
    const ratio = bitmap.width / bitmap.height
    return {
      display,
      thumb,
      width: bitmap.width,
      height: bitmap.height,
      orientation: ratio > 1.05 ? 'landscape' : ratio < 0.95 ? 'portrait' : 'square',
      dominantColor: averageColor(bitmap),
    }
  } finally {
    bitmap.close()
  }
}

export type ExifInfo = {
  camera?: string
  lens?: string
  iso?: number
  shutter_speed?: string
  aperture?: string
  focal_length?: string
  taken_at?: string
  latitude?: number
  longitude?: number
}

/** Reads camera details embedded by the camera. Never throws: missing EXIF just means the admin types them in. */
export async function readExif(file: File): Promise<ExifInfo> {
  try {
    const exifr = (await import('exifr')).default
    const d: any = await exifr.parse(file, { gps: true, pick: ['Make', 'Model', 'LensModel', 'ISO', 'ExposureTime', 'FNumber', 'FocalLength', 'DateTimeOriginal', 'latitude', 'longitude'] })
    if (!d) return {}
    const out: ExifInfo = {}
    const model = [d.Make, d.Model].filter(Boolean).join(' ').replace(/(\b\w+\b) \1/i, '$1')
    if (model) out.camera = model
    if (d.LensModel) out.lens = String(d.LensModel)
    if (d.ISO) out.iso = Number(d.ISO)
    if (d.ExposureTime) out.shutter_speed = d.ExposureTime >= 1 ? `${d.ExposureTime}s` : `1/${Math.round(1 / d.ExposureTime)}s`
    if (d.FNumber) out.aperture = `f/${Number(d.FNumber).toFixed(1).replace(/\.0$/, '')}`
    if (d.FocalLength) out.focal_length = `${Math.round(d.FocalLength)}mm`
    if (d.DateTimeOriginal instanceof Date) out.taken_at = d.DateTimeOriginal.toISOString().slice(0, 10)
    if (typeof d.latitude === 'number' && typeof d.longitude === 'number') {
      out.latitude = d.latitude
      out.longitude = d.longitude
    }
    return out
  } catch {
    return {}
  }
}
