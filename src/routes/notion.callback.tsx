import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { Loader2 } from 'lucide-react'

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

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/notion/callback')({
  component: NotionCallback,
})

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
