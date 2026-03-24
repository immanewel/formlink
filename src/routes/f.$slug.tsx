import { Link, createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { ArrowLeft } from 'lucide-react'
import { DB_ID, ID, SUBMISSIONS_COLLECTION, createAdminClient } from '#/lib/appwrite'
import { callClaude } from '#/lib/anthropic'
import { getFormBySlug, isFormActive } from '#/lib/forms'
import ChatWindow from '#/components/ChatWindow'
import { currentUserQueryOptions } from '#/components/Header'
import type { ChatMessage, Form, TurnResponse } from '#/types'

// ─── Server functions ─────────────────────────────────────────────────────────

const getFormFn = createServerFn()
  .inputValidator(z.object({ slug: z.string() }))
  .handler(async ({ data }): Promise<Form> => {
    const form = await getFormBySlug(data.slug)
    if (!isFormActive(form)) throw new Error('FORM_EXPIRED')
    return form
  })

const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
})

const submitTurnFn = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      slug: z.string(),
      message: z.string().min(1),
      history: z.array(chatMessageSchema),
    }),
  )
  .handler(async ({ data }): Promise<TurnResponse> => {
    const form = await getFormBySlug(data.slug)
    if (!isFormActive(form)) throw new Error('FORM_EXPIRED')

    let reply
    try {
      reply = await callClaude(form, data.history, data.message, {
        mcpServerUrl: process.env.NOTION_MCP_URL!,
        notionToken: process.env.NOTION_MCP_AUTH_TOKEN!,
      })
    } catch (err) {
      console.error('[submitTurnFn] callClaude failed:', err)
      throw err
    }

    // Claude called notion_create_page via MCP — data is now in Notion
    if (reply.mcpToolResult) {
      const resultContent = (reply.mcpToolResult.content as { type: string; text: string }[] | undefined) ?? []
      const notionPageUrl = resultContent.find((b) => b.type === 'text')?.text ?? ''

      const { databases } = createAdminClient()
      await databases.createDocument(DB_ID, SUBMISSIONS_COLLECTION, ID.unique(), {
        form_id: form.$id,
        notion_page_id: notionPageUrl,
        collected_data: JSON.stringify({}),
        feature_collection: null,
        completed: true,
      })

      return {
        type: 'complete',
        notion_page_id: notionPageUrl,
        text: reply.text ?? 'Your response has been saved to Notion. Thank you!',
      }
    }

    return { type: 'message', text: reply.text ?? 'Could you tell me more?' }
  })

// ─── Query options factory ────────────────────────────────────────────────────

const formQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: ['form', slug] as const,
    queryFn: () => getFormFn({ data: { slug } }),
    staleTime: Infinity,
  })

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/f/$slug')({
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(formQueryOptions(params.slug)),
  errorComponent: FormError,
  component: FormPage,
})

// ─── Components ───────────────────────────────────────────────────────────────

function FormPage() {
  const { slug } = Route.useParams()
  const { data: form } = useQuery(formQueryOptions(slug))
  const { data: user } = useQuery(currentUserQueryOptions)
  const [history, setHistory] = useState<ChatMessage[]>([])
  const [isComplete, setIsComplete] = useState(false)

  const turnMutation = useMutation({
    mutationFn: ({ message, historySnapshot }: { message: string; historySnapshot: ChatMessage[] }) =>
      submitTurnFn({ data: { slug, message, history: historySnapshot } }),
    onSuccess: (data) => {
      setHistory((prev) => [...prev, { role: 'assistant', content: data.text }])
      if (data.type === 'complete') setIsComplete(true)
    },
    onError: (err: Error) => {
      console.error('[submitTurn]', err)
      setHistory((prev) => [
        ...prev,
        { role: 'assistant', content: `Something went wrong: ${err.message}` },
      ])
    },
  })

  function handleSend(message: string) {
    // Snapshot history BEFORE adding user message so callClaude receives
    // previous turns only — it appends the current message internally.
    const historySnapshot = [...history]
    setHistory((prev) => [...prev, { role: 'user', content: message }])
    turnMutation.mutate({ message, historySnapshot })
  }

  if (!form) return null

  return (
    <>
      {user && (
        <div
          className="px-4 py-2"
          style={{ borderBottom: '1px solid var(--line)', background: 'var(--header-bg)' }}
        >
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 no-underline transition hover:opacity-70"
            style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--sea-ink-soft)' }}
          >
            <ArrowLeft size={12} />
            Dashboard
          </Link>
        </div>
      )}
      <ChatWindow
      form={form}
      history={history}
      isLoading={turnMutation.isPending}
      isComplete={isComplete}
      onSend={handleSend}
    />
    </>
  )
}

function FormError({ error }: { error: Error }) {
  const isExpired = error.message === 'FORM_EXPIRED'

  return (
    <main className="page-wrap flex min-h-[calc(100dvh-57px)] items-center px-4 py-14">
      <div className="island-shell mx-auto w-full max-w-md rounded-2xl p-10 text-center">
        <p className="island-kicker mb-3">{isExpired ? 'Form closed' : 'Not found'}</p>
        <h1 className="display-title mb-3 text-2xl font-bold text-[var(--sea-ink)]">
          {isExpired
            ? 'This form is no longer accepting responses.'
            : 'Form not found.'}
        </h1>
        <p className="text-sm text-[var(--sea-ink-soft)]">
          {isExpired
            ? 'The creator has closed or expired this intake form.'
            : 'Double-check the link and try again.'}
        </p>
      </div>
    </main>
  )
}
