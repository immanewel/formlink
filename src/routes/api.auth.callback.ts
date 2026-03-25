import { createAPIFileRoute } from '@tanstack/react-start/api'
import { SESSION_COOKIE } from '#/lib/auth'

export const APIRoute = createAPIFileRoute('/api/auth/callback')({
  GET: async ({ request }) => {
    const url = new URL(request.url)
    const userId = url.searchParams.get('userId')
    const secret = url.searchParams.get('secret')

    if (!userId || !secret) {
      return new Response(null, { status: 302, headers: { Location: '/login' } })
    }

    try {
      const endpoint = process.env.APPWRITE_ENDPOINT!
      const projectId = process.env.APPWRITE_PROJECT_ID!

      // Exchange the one-time OAuth token for a real session via raw fetch —
      // bypasses any node-appwrite client issues and gives us the exact error.
      const res = await fetch(`${endpoint}/account/sessions/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Appwrite-Project': projectId,
        },
        body: JSON.stringify({ userId, secret }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        console.error('[api/auth/callback] Appwrite token exchange failed:', err)
        return new Response(null, { status: 302, headers: { Location: '/login' } })
      }

      const session = await res.json()
      const sessionSecret: string = session.secret

      // Store Notion token — best effort for Phase 1
      if (session.providerAccessToken) {
        try {
          const { createAdminClient } = await import('#/lib/appwrite')
          const { users } = createAdminClient()
          await users.updatePrefs(userId, { notion_access_token: session.providerAccessToken })
        } catch { /* non-fatal */ }
      }

      const isProd = process.env.NODE_ENV === 'production'
      const cookieParts = [
        `${SESSION_COOKIE}=${sessionSecret}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Lax',
        `Max-Age=${60 * 60 * 24 * 30}`,
        ...(isProd ? ['Secure'] : []),
      ]

      return new Response(null, {
        status: 302,
        headers: {
          Location: '/dashboard',
          'Set-Cookie': cookieParts.join('; '),
        },
      })
    } catch (err) {
      console.error('[api/auth/callback] unexpected error:', err)
      return new Response(null, { status: 302, headers: { Location: '/login' } })
    }
  },
})
