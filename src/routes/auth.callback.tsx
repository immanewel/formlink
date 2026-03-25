import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { createAdminClient, createAnonClient } from '#/lib/appwrite'

// ─── Server functions ─────────────────────────────────────────────────────────

/**
 * Returns the Appwrite Notion OAuth URL.
 * Exported so login + register pages can share it.
 */
export const notionOAuthUrlFn = createServerFn({ method: 'GET' }).handler(async () => {
  const endpoint = process.env.APPWRITE_ENDPOINT!
  const projectId = process.env.APPWRITE_PROJECT_ID!
  const appUrl = process.env.APP_URL ?? 'http://localhost:3000'

  // endpoint already includes /v1 (e.g. https://fra.cloud.appwrite.io/v1)
  const url = new URL(`${endpoint}/account/sessions/oauth2/notion`)
  url.searchParams.set('project', projectId)
  url.searchParams.set('success', `${appUrl}/auth/callback`)
  url.searchParams.set('failure', `${appUrl}/login`)
  return url.toString()
})

/**
 * Exchanges the one-time OAuth verification token for a real Appwrite session.
 * Returns the session secret — cookie is set by the caller (beforeLoad),
 * not here, so it lands in the correct SSR response context.
 */
const exchangeOAuthTokenFn = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ userId: z.string(), secret: z.string() }))
  .handler(async ({ data }) => {
    const { account } = createAnonClient()
    const session = await account.createSession(data.userId, data.secret)

    // Best-effort: store Notion token for Phase 1 MCP use
    if (session.providerAccessToken) {
      try {
        const { users } = createAdminClient()
        await users.updatePrefs(data.userId, { notion_access_token: session.providerAccessToken })
      } catch { /* non-fatal */ }
    }

    return { sessionSecret: session.secret }
  })

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/auth/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    secret: search.secret as string | undefined,
    userId: search.userId as string | undefined,
  }),
  beforeLoad: async ({ search }) => {
    const { secret, userId } = search
    if (!secret || !userId) throw redirect({ to: '/login' })

    const { sessionSecret } = await exchangeOAuthTokenFn({ data: { userId, secret } })

    // Set cookie here — in the same SSR response context as the redirect,
    // not inside the server function where it would be in a separate HTTP context.
    const { setSessionCookie } = await import('#/lib/auth')
    setSessionCookie(sessionSecret)

    throw redirect({ to: '/dashboard' })
  },
  component: () => null,
})
