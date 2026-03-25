import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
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
 * Called from the CLIENT after Appwrite's OAuth redirect.
 * Exchanges the one-time token for a real session and sets the cookie.
 * Must be called client-side (RPC) — setCookie in server fns only works
 * when the fn is called as a normal HTTP request from the browser, not
 * from a beforeLoad/loader during SSR.
 */
const finalizeOAuthFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ userId: z.string(), secret: z.string() }))
  .handler(async ({ data }) => {
    const { account } = createAnonClient()
    const session = await account.createSession(data.userId, data.secret)

    const { setSessionCookie } = await import('#/lib/auth')
    setSessionCookie(session.secret)

    // Best-effort: store Notion token for Phase 1 MCP use
    if (session.providerAccessToken) {
      try {
        const { users } = createAdminClient()
        await users.updatePrefs(data.userId, { notion_access_token: session.providerAccessToken })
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
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!secret || !userId) {
      router.navigate({ to: '/login' })
      return
    }

    finalizeOAuthFn({ data: { userId, secret } })
      .then(() => {
        router.navigate({ to: '/dashboard' })
      })
      .catch(() => {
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
