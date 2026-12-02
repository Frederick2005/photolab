import { createFileRoute } from '@tanstack/react-router'
import { handler, json } from '@/server/http.server'
import { getUser } from '@/server/auth.server'

export const Route = createFileRoute('/api/me')({
  server: {
    handlers: {
      // Who am I, and am I an admin? The browser uses this to show/hide admin UI;
      // every admin API re-checks on the server regardless.
      GET: handler(async ({ request }) => {
        const user = await getUser(request)
        return json({ user })
      }),
    },
  },
})
