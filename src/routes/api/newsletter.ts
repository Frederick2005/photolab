import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson } from '@/server/http.server'
import { query } from '@/server/db.server'

const schema = z.object({ email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254) })

export const Route = createFileRoute('/api/newsletter')({
  server: {
    handlers: {
      POST: handler(async ({ request }) => {
        const { email } = await readJson(request, schema)
        // Idempotent. An unauthenticated call must never undo someone's unsubscribe, so existing rows are left alone.
        // The response never reveals whether the address was already on the list.
        await query(
          `INSERT INTO newsletter_subscribers (email) VALUES ($1)
           ON CONFLICT ((lower(email))) DO NOTHING`,
          [email],
        )
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
