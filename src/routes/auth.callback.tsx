import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { createSessionClient } from '#/lib/appwrite'
import { setSessionCookie } from '#/lib/auth'

// ─── Server functions ─────────────────────────────────────────────────────────

/**
 * Returns the Appwrite Notion OAuth URL.
 * Exported so login + register pages can share it.
 */
export const notionOAuthUrlFn = createServerFn({ method: 'GET' }).handler(async () => {
  const endpoint = process.env.APPWRITE_ENDPOINT!
  const projectId = process.env.APPWRITE_PROJECT_ID!
  const appUrl = process.env.APP_URL ?? 'http://localhost:3000'

  const url = new URL(`${endpoint}/v1/account/sessions/oauth2/notion`)
  url.searchParams.set('project', projectId)
  url.searchParams.set('success', `${appUrl}/auth/callback`)
  url.searchParams.set('failure', `${appUrl}/login`)
  return url.toString()
})

const oauthCallbackFn = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ secret: z.string(), userId: z.string() }))
  .handler(async ({ data }) => {
    const { account } = createSessionClient(data.secret)

    // Grab the Notion access token from the session — this is the user's
    // own Notion integration token, ready for Phase 1 MCP calls.
    const session = await account.getSession('current')
    if (session.providerAccessToken) {
      await account.updatePrefs({ notion_access_token: session.providerAccessToken })
    }

    setSessionCookie(data.secret)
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
