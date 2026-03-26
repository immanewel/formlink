import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'
import { createSessionClient } from '#/lib/appwrite'
import { getAuthUser, SESSION_COOKIE } from '#/lib/auth'

// ─── Server functions ─────────────────────────────────────────────────────────

/**
 * Builds the Notion OAuth URL for the "Connect Notion" flow.
 * Uses Formlink's own NOTION_CLIENT_ID — separate from Appwrite auth.
 */
export const buildNotionOAuthUrlFn = createServerFn({ method: 'GET' }).handler(() => {
  const params = new URLSearchParams({
    client_id: process.env.NOTION_CLIENT_ID!,
    redirect_uri: process.env.NOTION_REDIRECT_URI!,
    response_type: 'code',
    owner: 'user',
  })
  return `https://api.notion.com/v1/oauth/authorize?${params.toString()}`
})

/**
 * Exchanges a Notion OAuth code for an access token and stores it
 * in Appwrite account prefs, scoped to the logged-in user.
 */
const exchangeNotionCodeFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ code: z.string() }))
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('NOT_AUTHENTICATED')

    const credentials = Buffer.from(
      `${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`,
    ).toString('base64')

    const res = await fetch('https://api.notion.com/v1/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code: data.code,
        redirect_uri: process.env.NOTION_REDIRECT_URI,
      }),
    })

    if (!res.ok) {
      const body = await res.text()
      throw new Error(`NOTION_TOKEN_EXCHANGE_FAILED: ${body}`)
    }

    const json = await res.json()
    const accessToken = json.access_token as string | undefined
    if (!accessToken) throw new Error('NO_ACCESS_TOKEN')

    // Store via account.updatePrefs — merges with existing prefs, scoped to user
    const sessionSecret = getCookie(SESSION_COOKIE)!
    const { account } = createSessionClient(sessionSecret)
    await account.updatePrefs({ notion_access_token: accessToken })
  })

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/notion/callback')({
  validateSearch: z.object({
    code: z.string().optional(),
    error: z.string().optional(),
  }),

  beforeLoad: async ({ search }) => {
    // Always a full page load from Notion redirect — skip client-side navigation
    if (typeof window !== 'undefined') return

    if (search.error || !search.code) {
      throw redirect({ to: '/dashboard' })
    }

    try {
      await exchangeNotionCodeFn({ data: { code: search.code } })
    } catch (err) {
      console.error('[notion-oauth] token exchange failed:', err)
      throw redirect({ to: '/dashboard' })
    }

    throw redirect({ to: '/dashboard' })
  },

  component: NotionCallback,
})

// ─── Component ───────────────────────────────────────────────────────────────
// Shown briefly during client hydration before the server redirect resolves.

function NotionCallback() {
  return (
    <main className="page-wrap flex min-h-[calc(100dvh-57px)] items-center justify-center px-4">
      <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--sea-ink-soft)' }}>
        <Loader2 size={16} className="animate-spin" />
        Connecting Notion…
      </div>
    </main>
  )
}
