import { z } from 'zod'

const optText = (max: number) => z.string().trim().max(max).nullish()

/** Every photo field an admin may set. Anything not listed here is ignored (no mass assignment). */
export const photoFieldsSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  slug: z.string().trim().toLowerCase().max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only use a-z, 0-9 and dashes').optional(),
  description: optText(5000),
  photographer: z.string().trim().min(1).max(200).optional(),
  image_url: z.string().trim().min(1).max(2000),
  thumb_url: optText(2000),
  medium_url: optText(2000),
  watermark_url: optText(2000),
  original_key: optText(500),
  width: z.number().int().positive().nullish(),
  height: z.number().int().positive().nullish(),
  orientation: z.enum(['landscape', 'portrait', 'square']).nullish(),
  dominant_color: optText(20),
  camera: optText(200),
  lens: optText(200),
  iso: z.number().int().positive().nullish(),
  shutter_speed: optText(50),
  aperture: optText(50),
  focal_length: optText(50),
  taken_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').nullish(),
  location: optText(200),
  country: optText(100),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  price_digital: z.number().min(0).max(100000),
  price_print: z.number().min(0).max(100000),
  is_featured: z.boolean().optional(),
  is_bestseller: z.boolean().optional(),
  is_limited: z.boolean().optional(),
  edition_size: z.number().int().positive().nullish(),
  print_available: z.boolean().optional(),
  download_available: z.boolean().optional(),
  is_published: z.boolean().optional(),
  alt_text: optText(500),
  tags: z.array(z.string().trim().min(1).max(50)).max(30).optional(),
  keywords: z.array(z.string().trim().min(1).max(50)).max(30).optional(),
  copyright: optText(300),
  license: optText(40),
})

export const photoCreateSchema = photoFieldsSchema.extend({
  category_id: z.string().uuid().nullish(),
  collection_id: z.string().uuid().nullish(),
})

export const photoUpdateSchema = photoCreateSchema.partial()

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'photo'
