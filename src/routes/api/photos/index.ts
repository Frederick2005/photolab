import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readQuery } from '@/server/http.server'
import { query, PHOTO_COLS } from '@/server/db.server'

const listSchema = z.object({
  filter: z.enum(['all', 'featured', 'bestseller', 'limited']).default('all'),
  orientation: z.enum(['landscape', 'portrait', 'square']).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'popular', 'price-asc', 'price-desc']).default('newest'),
  print: z.enum(['1']).optional(),
  download: z.enum(['1']).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
})

// Whitelisted ORDER BY fragments — never interpolate user input into SQL.
const ORDER: Record<string, string> = {
  newest: 'created_at DESC, id',
  popular: 'view_count DESC, created_at DESC, id',
  'price-asc': 'price_digital ASC, id',
  'price-desc': 'price_digital DESC, id',
}

export const Route = createFileRoute('/api/photos/')({
  server: {
    handlers: {
      GET: handler(async ({ request }) => {
        const p = readQuery(request, listSchema)
        const where = ['is_published']
        const params: unknown[] = []
        const bind = (value: unknown) => {
          params.push(value)
          return `$${params.length}`
        }

        if (p.filter === 'featured') where.push('is_featured')
        if (p.filter === 'bestseller') where.push('is_bestseller')
        if (p.filter === 'limited') where.push('is_limited')
        if (p.print) where.push('print_available')
        if (p.download) where.push('download_available')
        if (p.orientation) where.push(`orientation = ${bind(p.orientation)}`)
        if (p.q) {
          // Escape LIKE wildcards so "100%" or "a_b" are searched literally.
          const needle = p.q.toLowerCase().replace(/[\\%_]/g, '\\$&')
          where.push(`search_text LIKE '%' || ${bind(needle)} || '%' ESCAPE '\\'`)
        }

        const limitParam = bind(p.limit + 1) // fetch one extra row to know if there is a next page
        const offsetParam = bind((p.page - 1) * p.limit)
        const rows = await query(
          `SELECT ${PHOTO_COLS} FROM photos WHERE ${where.join(' AND ')}
           ORDER BY ${ORDER[p.sort]} LIMIT ${limitParam} OFFSET ${offsetParam}`,
          params,
        )
        return json({ items: rows.slice(0, p.limit), hasMore: rows.length > p.limit }, { cache: 'public' })
      }),
    },
  },
})
