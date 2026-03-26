import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Loader2 } from 'lucide-react'
import { z } from 'zod'
import { ID, Query, createAdminClient, createSessionClient } from '#/lib/appwrite'
import { setSessionCookie } from '#/lib/auth'

// ─── Server functions ─────────────────────────────────────────────────────────

/**
 * Builds the Notion OAuth URL.
 * Used for BOTH sign-in and "Connect Notion" — single flow handles auth + token.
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
 * Handles the Notion OAuth callback for both new and returning users.
 * 1. Exchanges code for Notion access token
 * 2. Gets Notion user info (email + name)
 * 3. Finds or creates Appwrite account
 * 4. Creates session via users.createToken (no password required)
 * 5. Sets session cookie
 * 6. Stores Notion token in user prefs
 */
const handleNotionCallbackFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ code: z.string() }))
  .handler(async ({ data }) => {
    // 1. Exchange code for Notion access token
    const credentials = Buffer.from(
      `${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`,
    ).toString('base64')

    const tokenRes = await fetch('https://api.notion.com/v1/oauth/token', {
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

    if (!tokenRes.ok) {
      const body = await tokenRes.text()
      throw new Error(`NOTION_TOKEN_EXCHANGE_FAILED: ${body}`)
    }

    const tokenJson = await tokenRes.json()
    const accessToken = tokenJson.access_token as string | undefined
    if (!accessToken) throw new Error('NO_ACCESS_TOKEN')

    // 2. Extract user info from token response (owner.user = the human who authorized)
    const ownerUser = tokenJson.owner?.user
    const notionUserId: string = ownerUser?.id ?? tokenJson.bot_id ?? 'unknown'
    const email: string =
      ownerUser?.person?.email ?? `notion_${notionUserId}@formlink.internal`
    const name: string = ownerUser?.name ?? 'Notion User'


    // 3. Find or create Appwrite account
    const { users } = createAdminClient()
    let userId: string

    const list = await users.list([Query.equal('email', [email])])
    if (list.users.length > 0) {
      userId = list.users[0].$id
    } else {
      const newUser = await users.create(ID.unique(), email, undefined, undefined, name)
      userId = newUser.$id
    }

    // Mark email as verified — identity confirmed via Notion OAuth
    await users.updateEmailVerification(userId, true)

    // 4. Create session via short-lived token (no password needed)
    const token = await users.createToken(userId)
    const { account } = createAdminClient()
    const session = await account.createSession(userId, token.secret)

    // 5. Set session cookie
    setSessionCookie(session.secret)

    // 6. Store Notion token in user prefs
    const { account: userAccount } = createSessionClient(session.secret)
    await userAccount.updatePrefs({ notion_access_token: accessToken })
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
      throw redirect({ to: '/' })
    }

    try {
      await handleNotionCallbackFn({ data: { code: search.code } })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('[notion-oauth] callback failed:', msg, err)
      throw redirect({ to: `/?oauth_error=${encodeURIComponent(msg)}` })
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
