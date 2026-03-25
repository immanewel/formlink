import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { createAdminClient } from '#/lib/appwrite'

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
    // Set cookie first — if anything below fails, user is still logged in
    const { setSessionCookie } = await import('#/lib/auth')
    setSessionCookie(data.secret)

    // Store Notion token in user prefs — best effort, non-fatal for Phase 1
    try {
      const { users } = createAdminClient()
      const sessions = await users.listSessions(data.userId)
      const notionSession = sessions.sessions.find((s) => s.provider === 'notion')
      if (notionSession?.providerAccessToken) {
        await users.updatePrefs(data.userId, { notion_access_token: notionSession.providerAccessToken })
      }
    } catch {
      // non-fatal — user is logged in, token stored on next login attempt
    }

    return { success: true as const }
  })

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/auth/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    secret: search.secret as string | undefined,
    userId: search.userId as string | undefined,
  }),
  loader: async ({ location }) => {
    const { secret, userId } = location.search
    if (!secret || !userId) throw redirect({ to: '/login' })
    await oauthCallbackFn({ data: { secret, userId } })
    throw redirect({ to: '/dashboard' })
  },
  component: () => null,
})
