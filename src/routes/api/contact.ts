import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { handler, json, readJson, HttpError } from '@/server/http.server'
import { query, queryOne } from '@/server/db.server'
import { env } from '@/server/env.server'
import { sendEmail } from '@/server/email.server'

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(200),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254),
  subject: z.string().trim().max(100).default('general'),
  message: z.string().trim().min(1, 'Message is required.').max(5000),
})

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export const Route = createFileRoute('/api/contact')({
  server: {
    handlers: {
      POST: handler(async ({ request }) => {
        const input = await readJson(request, schema)

        // Max 3 messages per email per hour (backed by an index, so it stays cheap).
        const recent = await queryOne<{ n: string }>(
          `SELECT count(*)::text AS n FROM contact_submissions
            WHERE lower(email) = $1 AND created_at > now() - interval '1 hour'`,
          [input.email],
        )
        if (Number(recent?.n ?? 0) >= 3) {
          throw new HttpError(429, 'Too many messages. Please try again later.')
        }

        await query(`INSERT INTO contact_submissions (name, email, subject, message) VALUES ($1, $2, $3, $4)`, [
          input.name, input.email, input.subject, input.message,
        ])

        if (env.contactInbox) {
          await sendEmail({
            to: env.contactInbox,
            replyTo: input.email,
            subject: `[PhotoHub contact] ${input.subject} — ${input.name}`,
            html: `<p><strong>${escapeHtml(input.name)}</strong> &lt;${escapeHtml(input.email)}&gt;</p><p>${escapeHtml(input.message).replace(/\n/g, '<br>')}</p>`,
          })
        }
        return json({ ok: true })
      }, { limiter: 'strict' }),
    },
  },
})
