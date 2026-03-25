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

const oauthCallbackFn = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ secret: z.string(), userId: z.string() }))
  .handler(async ({ data }) => {
    // Exchange the one-time OAuth verification token for a real session.
    // data.secret from Appwrite's callback URL is NOT the session secret —
    // you must call createSession() to get the actual session.secret for cookie storage.
    const { account } = createAnonClient()
    const session = await account.createSession(data.userId, data.secret)

    const { setSessionCookie } = await import('#/lib/auth')
    setSessionCookie(session.secret)

    // Store Notion token in user prefs — best effort for Phase 1
    if (session.providerAccessToken) {
      try {
        const { users } = createAdminClient()
        await users.updatePrefs(data.userId, { notion_access_token: session.providerAccessToken })
      } catch {
        // non-fatal
      }
    }

    return { success: true as const }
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
    await oauthCallbackFn({ data: { secret, userId } })
    throw redirect({ to: '/dashboard' })
  },
  component: () => null,
})
