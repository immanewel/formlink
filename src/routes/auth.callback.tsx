import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'
import { createAdminClient, createAnonClient } from '#/lib/appwrite'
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

  // endpoint already includes /v1 (e.g. https://fra.cloud.appwrite.io/v1)
  const url = new URL(`${endpoint}/account/sessions/oauth2/notion`)
  url.searchParams.set('project', projectId)
  url.searchParams.set('success', `${appUrl}/auth/callback`)
  url.searchParams.set('failure', `${appUrl}/login`)
  return url.toString()
})

/**
 * Called from the CLIENT after Appwrite's OAuth redirect.
 * Exchanges the one-time token for a real session and sets the cookie.
 * Must be called client-side (RPC) — setCookie in server fns only works
 * when the fn is called as a normal HTTP request from the browser, not
 * from a beforeLoad/loader during SSR.
 */
const finalizeOAuthFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ userId: z.string(), secret: z.string() }))
  .handler(async ({ data }) => {
    let sessionSecret: string
    let notionToken: string | null = null

    // Strategy 1: try the callback URL secret directly as a session secret.
    // Appwrite 1.9 may already provide a usable session secret in the callback URL.
    try {
      const { createSessionClient } = await import('#/lib/appwrite')
      const { account: sessionAccount } = createSessionClient(data.secret)
      await sessionAccount.get() // throws if secret is not a valid session
      console.log('[oauth] strategy 1 (direct secret) worked')
      sessionSecret = data.secret
    } catch {
      // Strategy 2: exchange the one-time token via createSession()
      console.log('[oauth] strategy 1 failed, trying createSession()')
      try {
        const { account } = createAnonClient()
        const session = await account.createSession(data.userId, data.secret)
        console.log('[oauth] strategy 2 (createSession) worked, secret prefix:', session.secret?.slice(0, 8))
        sessionSecret = session.secret
        notionToken = session.providerAccessToken ?? null
      } catch (err) {
        console.error('[oauth] both strategies failed:', err)
        throw err
      }
    }

    setSessionCookie(sessionSecret)

    if (notionToken) {
      try {
        const { users } = createAdminClient()
        await users.updatePrefs(data.userId, { notion_access_token: notionToken })
      } catch { /* non-fatal */ }
    }

    return { success: true as const }
  })

// ─── Route ────────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/auth/callback')({
  validateSearch: (search: Record<string, unknown>) => ({
    secret: search.secret as string | undefined,
    userId: search.userId as string | undefined,
  }),
  component: AuthCallback,
})

// ─── Component ───────────────────────────────────────────────────────────────

function AuthCallback() {
  const { secret, userId } = Route.useSearch()
  const [error, setError] = useState<string | null>(null)
  const ran = useRef(false)

  useEffect(() => {
    // Guard against React Strict Mode double-invocation — the one-time OAuth
    // token would be consumed on the first call and fail on the second.
    if (ran.current) return
    ran.current = true

    if (!secret || !userId) {
      window.location.href = '/login'
      return
    }

    finalizeOAuthFn({ data: { userId, secret } })
      .then(() => {
        // Full page reload — ensures the server sees the freshly set cookie
        // on the /dashboard SSR request rather than relying on client routing.
        window.location.href = '/dashboard'
      })
      .catch((err: unknown) => {
        console.error('[auth/callback] finalizeOAuth failed:', err)
        setError('Sign-in failed. Please try again.')
      })
  }, [])

  return (
    <main className="page-wrap flex min-h-[calc(100dvh-57px)] items-center justify-center px-4">
      {error ? (
        <div className="text-center">
          <p className="mb-4 text-sm" style={{ color: '#f87171' }}>{error}</p>
          <a href="/login" className="text-sm font-medium" style={{ color: 'var(--lagoon)' }}>
            Back to login
          </a>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--sea-ink-soft)' }}>
          <Loader2 size={16} className="animate-spin" />
          Signing you in…
        </div>
      )}
    </main>
  )
}
