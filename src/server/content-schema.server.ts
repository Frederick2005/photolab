import { z } from 'zod'

const text = (max: number) => z.string().trim().max(max).nullish()
const slug = z.string().trim().toLowerCase().max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only use a-z, 0-9 and dashes')
const cover = z
  .string()
  .trim()
  .max(2000)
  .refine((u) => (/^\/api\/media\/[\w./-]+$/.test(u) && !u.includes('..')) || /^https:\/\//.test(u), 'Cover must be an uploaded image or an https link')
  .nullish()

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  slug: slug.optional(),
  description: text(1000),
  cover_url: cover,
  sort_order: z.number().int().min(0).max(10000).optional(),
})

export const collectionSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  slug: slug.optional(),
  description: text(2000),
  cover_url: cover,
  sort_order: z.number().int().min(0).max(10000).optional(),
})

export const journalSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  slug: slug.optional(),
  excerpt: text(500),
  body: z.string().max(100_000).nullish(),
  cover_url: cover,
  category: text(100),
  author: text(100),
  published: z.boolean().optional(),
})
