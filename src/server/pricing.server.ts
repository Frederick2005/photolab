import { z } from 'zod'
import { query } from './db.server'
import { HttpError } from './http.server'

export const MAX_QTY_PER_ITEM = 20
export const MAX_ITEMS_PER_ORDER = 50

/** The ONLY fields we accept from the browser for a cart line. Prices are never accepted. */
export const cartItemSchema = z.object({
  photoId: z.string().uuid(),
  productType: z.enum(['digital', 'print']),
  frameId: z.string().uuid().nullish(),
  sizeId: z.string().uuid().nullish(),
  license: z.string().max(40).nullish(),
  quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM),
})
export type CartItemInput = z.infer<typeof cartItemSchema>

export type PricedItem = {
  photoId: string
  frameId: string | null
  sizeId: string | null
  productType: 'digital' | 'print'
  license: string | null
  quantity: number
  unitCents: number
  totalCents: number
  title: string
  photographer: string | null
  thumbUrl: string | null
  frameName: string | null
  sizeLabel: string | null
}

const cents = (n: number | string) => Math.round(Number(n) * 100)

/**
 * Builds the order strictly from database rows: photo price + frame + size
 * (prints) or photo price + licence premium (digital). Also enforces
 * availability and limited-edition stock.
 */
export async function priceCart(items: CartItemInput[]): Promise<{ items: PricedItem[]; subtotalCents: number }> {
  if (items.length === 0) throw new HttpError(400, 'Your cart is empty.')
  if (items.length > MAX_ITEMS_PER_ORDER) throw new HttpError(400, 'Too many items in one order.')

  const photoIds = [...new Set(items.map((i) => i.photoId))]
  const frameIds = [...new Set(items.map((i) => i.frameId).filter((v): v is string => !!v))]
  const sizeIds = [...new Set(items.map((i) => i.sizeId).filter((v): v is string => !!v))]

  const [photos, frames, sizes, licenses] = await Promise.all([
    query<any>(
      `SELECT id, title, photographer, thumb_url, image_url, price_digital::text AS price_digital,
              price_print::text AS price_print, print_available, download_available, edition_size, edition_sold
         FROM photos WHERE is_published AND id = ANY($1::uuid[])`,
      [photoIds],
    ),
    frameIds.length
      ? query<any>(`SELECT id, name, price_modifier::text AS price_modifier FROM frames WHERE is_active AND id = ANY($1::uuid[])`, [frameIds])
      : Promise.resolve([] as any[]),
    sizeIds.length
      ? query<any>(`SELECT id, label, price_modifier::text AS price_modifier FROM print_sizes WHERE is_active AND id = ANY($1::uuid[])`, [sizeIds])
      : Promise.resolve([] as any[]),
    query<any>(`SELECT slug, price_modifier::text AS price_modifier FROM license_options WHERE is_active`),
  ])

  const photoMap = new Map(photos.map((p) => [p.id, p]))
  const frameMap = new Map(frames.map((f) => [f.id, f]))
  const sizeMap = new Map(sizes.map((s) => [s.id, s]))
  const licenseMap = new Map(licenses.map((l) => [l.slug, cents(l.price_modifier)]))

  // Limited editions: total prints requested per photo must fit what's left.
  const printQtyByPhoto = new Map<string, number>()
  for (const item of items) {
    if (item.productType === 'print') {
      printQtyByPhoto.set(item.photoId, (printQtyByPhoto.get(item.photoId) ?? 0) + item.quantity)
    }
  }

  const priced: PricedItem[] = items.map((item) => {
    const photo = photoMap.get(item.photoId)
    if (!photo) throw new HttpError(400, 'One of the photos in your cart is no longer available.')

    if (item.productType === 'digital') {
      if (!photo.download_available) throw new HttpError(400, `"${photo.title}" is not available as a digital download.`)
      // The browser cart stores display names ("Commercial"); the database keys are slugs.
      const license = (item.license ?? 'personal').trim().toLowerCase()
      const premium = licenseMap.get(license)
      if (premium === undefined) throw new HttpError(400, 'Invalid licence selection.')
      const unitCents = cents(photo.price_digital) + premium
      return {
        photoId: photo.id, frameId: null, sizeId: null, productType: 'digital', license,
        quantity: item.quantity, unitCents, totalCents: unitCents * item.quantity,
        title: photo.title, photographer: photo.photographer, thumbUrl: photo.thumb_url ?? photo.image_url,
        frameName: null, sizeLabel: null,
      }
    }

    if (!photo.print_available) throw new HttpError(400, `"${photo.title}" is not available as a print.`)
    if (photo.edition_size != null) {
      const remaining = photo.edition_size - (photo.edition_sold ?? 0)
      if ((printQtyByPhoto.get(photo.id) ?? 0) > remaining) {
        throw new HttpError(409, `"${photo.title}" — only ${Math.max(remaining, 0)} limited-edition print(s) left.`, 'edition_sold_out')
      }
    }
    const frame = item.frameId ? frameMap.get(item.frameId) : undefined
    const size = item.sizeId ? sizeMap.get(item.sizeId) : undefined
    if (item.frameId && !frame) throw new HttpError(400, 'Invalid frame selection.')
    if (item.sizeId && !size) throw new HttpError(400, 'Invalid size selection.')
    const unitCents = cents(photo.price_print) + cents(frame?.price_modifier ?? 0) + cents(size?.price_modifier ?? 0)
    return {
      photoId: photo.id, frameId: frame?.id ?? null, sizeId: size?.id ?? null, productType: 'print', license: null,
      quantity: item.quantity, unitCents, totalCents: unitCents * item.quantity,
      title: photo.title, photographer: photo.photographer, thumbUrl: photo.thumb_url ?? photo.image_url,
      frameName: frame?.name ?? null, sizeLabel: size?.label ?? null,
    }
  })

  const subtotalCents = priced.reduce((sum, i) => sum + i.totalCents, 0)
  if (subtotalCents <= 0) throw new HttpError(400, 'Order total must be greater than zero.')
  return { items: priced, subtotalCents }
}

export const centsToDecimal = (c: number) => (c / 100).toFixed(2)
