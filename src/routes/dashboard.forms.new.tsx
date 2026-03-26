import { createFileRoute, useRouter, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { CheckCircle2, Loader2, Tag, ArrowLeft, Pencil } from 'lucide-react'
import { DB_ID, ID, FORMS_COLLECTION, createAdminClient, getNotionToken } from '#/lib/appwrite'
import { getAuthUser } from '#/lib/auth'
import { getNotionSchema } from '#/lib/notion'
import { buildCreatorPrompt } from '#/lib/prompts'
import { callClaudeSimple } from '#/lib/anthropic'
import ChatWindow from '#/components/ChatWindow'
import type { ChatMessage, FieldContext, Form, NotionProperty } from '#/types'

// ─── Types ────────────────────────────────────────────────────────────────────

type ConversationTurn =
  | { type: 'message'; text: string }
  | { type: 'complete'; formData: FormReadyPayload & { schema: NotionProperty[] } }

type FormReadyPayload = {
  name: string
  description: string
  slug: string
  field_contexts: FieldContext[]
}

// ─── Zod schema for FORM_READY payload ───────────────────────────────────────

const formReadySchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  slug: z
    .string()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers, and hyphens only'),
  field_contexts: z.array(
    z.object({ notion_property: z.string(), intent: z.string() }),
  ),
})

function parseFormReady(text: string): FormReadyPayload | null {
  const marker = 'FORM_READY'
  const idx = text.indexOf(marker)
  if (idx === -1) return null
  const after = text.slice(idx + marker.length).trim()
  const jsonStart = after.indexOf('{')
  if (jsonStart === -1) return null
  const jsonStr = after.slice(jsonStart)
  let depth = 0
  let end = -1
  for (let i = 0; i < jsonStr.length; i++) {
    if (jsonStr[i] === '{') depth++
    else if (jsonStr[i] === '}') {
      depth--
      if (depth === 0) { end = i; break }
    }
  }
  if (end === -1) return null
  try {
    const parsed = JSON.parse(jsonStr.slice(0, end + 1))
    return formReadySchema.parse(parsed)
  } catch {
    return null
  }
}

// ─── Server functions ─────────────────────────────────────────────────────────

const createFormFromConversationFn = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      notion_database_id: z.string().min(1),
      dbName: z.string(),
      history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string() })),
      message: z.string().min(1),
    }),
  )
  .handler(async ({ data }): Promise<ConversationTurn> => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')

    const token = await getNotionToken(user.$id)
    if (!token) throw new Error('NOTION_NOT_CONNECTED')

    const schema = await getNotionSchema(data.notion_database_id, token)
    const systemPrompt = buildCreatorPrompt(data.dbName, schema)
    const text = await callClaudeSimple(systemPrompt, data.history, data.message)

    const formReady = parseFormReady(text)
    if (formReady) {
      return { type: 'complete', formData: { ...formReady, schema } }
    }

    return { type: 'message', text }
  })

const publishFormFn = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      name: z.string().min(1),
      description: z.string(),
      notion_database_id: z.string().min(1),
      slug: z.string().min(1).max(40).regex(/^[a-z0-9-]+$/),
      field_contexts: z.array(
        z.object({ notion_property: z.string(), intent: z.string() }),
      ),
      schema: z.array(z.object({ name: z.string(), type: z.string() })),
    }),
  )
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')

    const { databases } = createAdminClient()
    try {
      const doc = await databases.createDocument(DB_ID, FORMS_COLLECTION, ID.unique(), {
        user_id: user.$id,
        slug: data.slug,
        name: data.name,
        description: data.description,
        notion_database_id: data.notion_database_id,
        field_contexts: JSON.stringify(data.field_contexts),
        schema: JSON.stringify(data.schema),
        collect_location: false,
        allow_file_upload: false,
        expires_at: null,
        active: true,
      })
      return { id: doc.$id as string }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('409') || msg.includes('already exists')) {
        throw new Error('SLUG_TAKEN')
      }
      throw err
    }
  })

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/dashboard/forms/new')({
  validateSearch: z.object({
    dbId: z.string().optional(),
    dbName: z.string().optional(),
  }),
  component: NewFormPage,
})

// ─── Component ───────────────────────────────────────────────────────────────

function NewFormPage() {
  const { dbId, dbName } = Route.useSearch()
  const router = useRouter()

  const [history, setHistory] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [previewData, setPreviewData] = useState<(FormReadyPayload & { schema: NotionProperty[] }) | null>(null)
  const [editableSlug, setEditableSlug] = useState('')
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)

  // Guard: no DB selected
  if (!dbId || !dbName) {
    return (
      <div className="mx-auto max-w-lg pt-8 text-center">
        <p className="mb-4 text-sm text-[var(--sea-ink-soft)]">
          No Notion database selected. Please choose one from your dashboard.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-medium no-underline"
          style={{ color: 'var(--lagoon)' }}
        >
          <ArrowLeft size={14} />
          Back to dashboard
        </Link>
      </div>
    )
  }

  // Mock form object for ChatWindow display
  const mockForm: Form = {
    $id: '',
    user_id: '',
    slug: '',
    name: `Setting up: ${dbName}`,
    description: `I'll help you configure an AI-powered intake form for this Notion database.`,
    notion_database_id: dbId,
    field_contexts: [],
    schema: null,
    collect_location: false,
    allow_file_upload: false,
    expires_at: null,
    active: true,
    $createdAt: '',
  }

  const creatorGreeting = `Let's set up a conversational form for your "${dbName}" database. What will this form be used for?`

  async function handleSend(message: string) {
    setIsLoading(true)
    const newHistory: ChatMessage[] = [...history, { role: 'user', content: message }]
    setHistory(newHistory)

    try {
      const result = await createFormFromConversationFn({
        data: {
          notion_database_id: dbId,
          dbName,
          history,
          message,
        },
      })

      if (result.type === 'complete') {
        setHistory((h) => [...h, { role: 'assistant', content: 'Your form is ready! Review and publish it using the panel on the right.' }])
        setPreviewData(result.formData)
        setEditableSlug(result.formData.slug)
      } else {
        setHistory((h) => [...h, { role: 'assistant', content: result.text }])
      }
    } catch (err) {
      setHistory((h) => [...h, { role: 'assistant', content: 'Something went wrong. Please try again.' }])
      console.error(err)
    } finally {
      setIsLoading(false)
    }
  }

  async function handlePublish() {
    if (!previewData) return
    setIsPublishing(true)
    setPublishError(null)

    try {
      const result = await publishFormFn({
        data: {
          name: previewData.name,
          description: previewData.description,
          notion_database_id: dbId,
          slug: editableSlug,
          field_contexts: previewData.field_contexts,
          schema: previewData.schema,
        },
      })
      router.navigate({ to: '/dashboard/forms/$id', params: { id: result.id } })
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setPublishError(
        msg.includes('SLUG_TAKEN')
          ? 'This slug is already taken. Edit it above and try again.'
          : 'Failed to publish. Please try again.',
      )
    } finally {
      setIsPublishing(false)
    }
  }

  return (
    <div className="flex h-[calc(100dvh-57px)] gap-0 overflow-hidden">

      {/* ── Chat panel ──────────────────────────────────────────────────────── */}
      <div className="min-w-0 flex-1">
        <ChatWindow
          form={mockForm}
          history={history}
          isLoading={isLoading}
          isComplete={!!previewData}
          onSend={handleSend}
          greeting={creatorGreeting}
          className="h-full"
        />
      </div>

      {/* ── Preview panel (desktop only) ────────────────────────────────────── */}
      <div
        className="hidden w-80 flex-shrink-0 overflow-y-auto lg:flex lg:flex-col"
        style={{ borderLeft: '1px solid var(--line)', background: 'var(--surface)' }}
      >
        {!previewData ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div
              className="mb-4 flex h-10 w-10 items-center justify-center rounded-full"
              style={{ background: 'var(--surface-strong)', border: '1px solid var(--line)' }}
            >
              <Tag size={16} style={{ color: 'var(--lagoon)', opacity: 0.6 }} />
            </div>
            <p className="mb-1 text-sm font-medium text-[var(--sea-ink)]">Form preview</p>
            <p className="text-xs text-[var(--sea-ink-soft)]">
              Your form configuration will appear here once the AI has gathered enough context.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-5 p-6">
            <div>
              <p className="island-kicker mb-3">Form ready</p>
              <h2 className="mb-1 text-base font-semibold text-[var(--sea-ink)]">{previewData.name}</h2>
              {previewData.description && (
                <p className="text-xs text-[var(--sea-ink-soft)]">{previewData.description}</p>
              )}
            </div>

            {/* Editable slug */}
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--sea-ink)]">
                <Pencil size={11} style={{ color: 'var(--lagoon)', opacity: 0.7 }} />
                Slug
              </label>
              <div
                className="flex items-center rounded-xl"
                style={{ border: '1px solid var(--line)', background: 'var(--surface-strong)', overflow: 'hidden' }}
              >
                <span className="px-3 py-2 text-xs text-[var(--sea-ink-soft)]">/f/</span>
                <input
                  type="text"
                  value={editableSlug}
                  onChange={(e) => setEditableSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className="flex-1 bg-transparent px-1 py-2 text-xs text-[var(--sea-ink)] outline-none"
                />
              </div>
            </div>

            {/* Field contexts */}
            {previewData.field_contexts.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--sea-ink)]">Field contexts</p>
                <div className="flex flex-col gap-2">
                  {previewData.field_contexts.map((fc) => (
                    <div key={fc.notion_property} className="rounded-lg p-2.5" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
                      <p className="mb-0.5 text-[11px] font-medium text-[var(--sea-ink)]">{fc.notion_property}</p>
                      <p className="text-[11px] text-[var(--sea-ink-soft)]">{fc.intent}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {publishError && (
              <p
                className="rounded-lg px-3 py-2 text-xs"
                style={{
                  border: '1px solid rgba(239,68,68,0.25)',
                  background: 'rgba(239,68,68,0.08)',
                  color: '#f87171',
                }}
              >
                {publishError}
              </p>
            )}

            <button
              onClick={handlePublish}
              disabled={isPublishing || !editableSlug}
              className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
              style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
            >
              {isPublishing ? (
                <><Loader2 size={14} className="animate-spin" /> Publishing…</>
              ) : (
                <><CheckCircle2 size={14} /> Publish Form</>
              )}
            </button>
          </div>
        )}
      </div>

    </div>
  )
}
