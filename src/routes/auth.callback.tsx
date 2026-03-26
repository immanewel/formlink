import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'

import { createAnonClient, createAdminClient, createSessionClient, OAuthProvider } from '#/lib/appwrite'

// ─── Server functions ─────────────────────────────────────────────────────────

/**
 * Returns the Appwrite Notion OAuth URL via the token-based flow.
 * Uses `createOAuth2Token` (recommended for SSR) instead of manually
 * constructing the old `createOAuth2Session` REST URL.
 * Exported so login + register pages can share it.
 */
export const notionOAuthUrlFn = createServerFn({ method: 'GET' }).handler(async () => {
  const appUrl = process.env.APP_URL ?? 'http://localhost:3000'
  const { account } = createAnonClient()
  const redirectUrl = await account.createOAuth2Token(
    OAuthProvider.Notion,
    `${appUrl}/auth/callback`,
    `${appUrl}/login`,
  )
  return redirectUrl
})

/**
 * Exchanges the one-time OAuth token for a full session and sets the cookie.
 * MUST use the admin client (with API key) — the anonymous client returns
 * session.secret as empty string because it lacks the sessions.write scope.
 */
const exchangeOAuthSessionFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ userId: z.string(), secret: z.string() }))
  .handler(async ({ data }) => {
    const { account } = createAdminClient()
    const session = await account.createSession(data.userId, data.secret)

    // Set the httpOnly session cookie
    const { setCookie } = await import('@tanstack/react-start/server')
    setCookie('formlink-session', session.secret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    })

    // Store Notion access token for Phase 1 MCP.
    // admin account.createSession() returns providerAccessToken as empty string,
    // so fetch the full session via session client which always includes it.
    try {
      const { account: sessionAccount } = createSessionClient(session.secret)
      const fullSession = await sessionAccount.getSession('current')
      if (fullSession.providerAccessToken) {
        const { users } = createAdminClient()
        await users.updatePrefs(data.userId, { notion_access_token: fullSession.providerAccessToken })
      }
    } catch { /* non-fatal */ }

    return { success: true as const }
  })

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/auth/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    secret: search.secret as string | undefined,
    userId: search.userId as string | undefined,
  }),

  /**
   * Runs during the SSR request after OAuth redirect.
   * Delegates session exchange to a proper server function (exchangeOAuthSessionFn)
   * so that setCookie targets the correct H3 event context.
   */
  beforeLoad: async ({ search }) => {
    const { userId, secret } = search

    if (!userId || !secret) {
      throw redirect({ to: '/login' })
    }

    // Client-side navigation: skip (OAuth redirect is always a full page load).
    if (typeof window !== 'undefined') return

    try {
      await exchangeOAuthSessionFn({ data: { userId, secret } })
    } catch (err) {
      console.error('[oauth] Session exchange failed:', err)
      throw redirect({ to: '/login' })
    }

    throw redirect({ to: '/dashboard' })
  },

  component: AuthCallback,
})

// ─── Component ───────────────────────────────────────────────────────────────
// Shown briefly during client hydration before the server redirect resolves,
// or if beforeLoad skips (client-side navigation edge case).

function AuthCallback() {
  return (
    <main className="page-wrap flex min-h-[calc(100dvh-57px)] items-center justify-center px-4">
      <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--sea-ink-soft)' }}>
        <Loader2 size={16} className="animate-spin" />
        Signing you in…
      </div>
    </main>
  )
}
