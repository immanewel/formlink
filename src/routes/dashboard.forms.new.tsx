import { createFileRoute, useRouter, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { CheckCircle2, Loader2, ArrowLeft, Pencil, Database, Sparkles, Tag, ExternalLink } from 'lucide-react'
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
      <div className="flex min-h-[calc(100dvh-57px)] items-center justify-center px-4">
        <div className="island-shell mx-auto w-full max-w-sm rounded-2xl p-10 text-center">
          <Database size={24} className="mx-auto mb-4" style={{ color: 'var(--lagoon)', opacity: 0.4 }} />
          <p className="mb-1 text-sm font-semibold text-[var(--sea-ink)]">No database selected</p>
          <p className="mb-6 text-xs text-[var(--sea-ink-soft)]">
            Choose a Notion database from your dashboard to get started.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold no-underline transition hover:opacity-80"
            style={{ color: 'var(--lagoon)' }}
          >
            <ArrowLeft size={13} />
            Back to dashboard
          </Link>
        </div>
      </div>
    )
  }

  const mockForm: Form = {
    $id: '',
    user_id: '',
    slug: '',
    name: dbName,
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
        data: { notion_database_id: dbId, dbName, history, message },
      })

      if (result.type === 'complete') {
        setHistory((h) => [...h, { role: 'assistant', content: 'Your form is ready! Review the configuration on the right and publish when you\'re happy.' }])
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
          ? 'This slug is already taken — edit it and try again.'
          : 'Failed to publish. Please try again.',
      )
    } finally {
      setIsPublishing(false)
    }
  }

  const step = !history.length ? 0 : previewData ? 2 : 1

  return (
    <div className="flex h-[calc(100dvh-57px)] flex-col overflow-hidden">

      {/* ── Context bar ─────────────────────────────────────────────────────── */}
      <div
        className="flex flex-shrink-0 items-center gap-4 px-5 py-3"
        style={{ borderBottom: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(12px)' }}
      >
        <Link
          to="/dashboard"
          className="flex items-center gap-1.5 no-underline transition hover:opacity-70"
          style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--sea-ink-soft)' }}
        >
          <ArrowLeft size={12} />
          Dashboard
        </Link>

        <div style={{ width: '1px', height: '14px', background: 'var(--line)' }} />

        {/* DB chip */}
        <div
          className="flex items-center gap-2 rounded-lg px-2.5 py-1"
          style={{ border: '1px solid var(--chip-line)', background: 'var(--chip-bg)' }}
        >
          <Database size={11} style={{ color: 'var(--lagoon)', opacity: 0.7 }} />
          <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.06em', color: 'var(--sea-ink)' }}>
            {dbName}
          </span>
        </div>

        {/* Step dots */}
        <div className="ml-auto flex items-center gap-2">
          {['Describe', 'Configure', 'Publish'].map((label, i) => (
            <div key={label} className="flex items-center gap-1.5">
              <div
                className="flex h-5 w-5 items-center justify-center rounded-full transition-all duration-300"
                style={{
                  background: i <= step ? 'var(--lagoon)' : 'var(--surface-strong)',
                  border: `1px solid ${i <= step ? 'var(--lagoon)' : 'var(--line)'}`,
                }}
              >
                <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '9px', color: i <= step ? 'var(--palm-text)' : 'var(--sea-ink-soft)', fontWeight: 700 }}>
                  {i + 1}
                </span>
              </div>
              <span
                className="hidden sm:block"
                style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', letterSpacing: '0.08em', textTransform: 'uppercase', color: i <= step ? 'var(--sea-ink)' : 'var(--sea-ink-soft)', transition: 'color 300ms' }}
              >
                {label}
              </span>
              {i < 2 && <div style={{ width: '16px', height: '1px', background: i < step ? 'var(--lagoon)' : 'var(--line)', transition: 'background 300ms' }} />}
            </div>
          ))}
        </div>
      </div>

      {/* ── Panels ──────────────────────────────────────────────────────────── */}
      <div className="flex min-h-0 flex-1">

        {/* Chat panel */}
        <div className="min-w-0 flex-1">
          <ChatWindow
            form={mockForm}
            history={history}
            isLoading={isLoading}
            isComplete={!!previewData}
            onSend={handleSend}
            greeting={creatorGreeting}
            compact
            className="h-full"
          />
        </div>

        {/* Preview panel */}
        <div
          className="hidden w-96 flex-shrink-0 overflow-y-auto lg:flex lg:flex-col"
          style={{ borderLeft: '1px solid var(--line)', background: 'var(--surface)' }}
        >
          {!previewData ? (
            <EmptyPreview />
          ) : (
            <ReadyPreview
              previewData={previewData}
              editableSlug={editableSlug}
              setEditableSlug={setEditableSlug}
              publishError={publishError}
              isPublishing={isPublishing}
              onPublish={handlePublish}
            />
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Empty preview state ──────────────────────────────────────────────────────

function EmptyPreview() {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden p-10 text-center">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute"
        style={{
          top: '20%', left: '50%', transform: 'translateX(-50%)',
          width: '280px', height: '280px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(45,255,180,0.06), transparent 65%)',
          filter: 'blur(4px)',
        }}
      />

      {/* Animated field chips */}
      <div className="relative mb-8 h-24 w-full">
        {[
          { label: 'Name', left: '12%', top: '10%', delay: '0ms' },
          { label: 'Email', left: '58%', top: '0%', delay: '180ms' },
          { label: 'Budget', left: '30%', top: '55%', delay: '360ms' },
          { label: 'Timeline', left: '62%', top: '52%', delay: '540ms' },
        ].map(({ label, left, top, delay }) => (
          <div
            key={label}
            className="absolute flex items-center gap-1.5 rounded-full px-3 py-1"
            style={{
              left, top, border: '1px solid var(--chip-line)',
              background: 'var(--chip-bg)',
              backdropFilter: 'blur(6px)',
              animation: `glow-pulse 3s ${delay} infinite`,
            }}
          >
            <div className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--lagoon)', opacity: 0.6 }} />
            <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', color: 'var(--sea-ink-soft)', letterSpacing: '0.06em' }}>
              {label}
            </span>
          </div>
        ))}
      </div>

      <div
        className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl"
        style={{ background: 'var(--surface-strong)', border: '1px solid var(--line)' }}
      >
        <Sparkles size={15} style={{ color: 'var(--lagoon)', opacity: 0.7 }} />
      </div>
      <p className="mb-2 text-sm font-semibold text-[var(--sea-ink)]">Form preview</p>
      <p className="max-w-[200px] text-xs leading-relaxed text-[var(--sea-ink-soft)]">
        Your form configuration will appear here once the AI has gathered enough context.
      </p>
    </div>
  )
}

// ─── Ready preview state ──────────────────────────────────────────────────────

function ReadyPreview({
  previewData,
  editableSlug,
  setEditableSlug,
  publishError,
  isPublishing,
  onPublish,
}: {
  previewData: FormReadyPayload & { schema: NotionProperty[] }
  editableSlug: string
  setEditableSlug: (v: string) => void
  publishError: string | null
  isPublishing: boolean
  onPublish: () => void
}) {
  return (
    <div className="flex flex-col gap-0 p-5">

      {/* Header */}
      <div
        className="rise-in mb-5 rounded-xl p-4"
        style={{
          border: '1px solid rgba(45,255,180,0.2)',
          background: 'rgba(45,255,180,0.04)',
          boxShadow: '0 1px 0 rgba(45,255,180,0.06) inset',
        }}
      >
        <p className="island-kicker mb-2 flex items-center gap-1.5">
          <CheckCircle2 size={10} />
          Form ready
        </p>
        <h2 className="mb-1 text-sm font-bold text-[var(--sea-ink)]">{previewData.name}</h2>
        {previewData.description && (
          <p
            className="text-xs leading-relaxed"
            style={{ fontFamily: 'Fraunces, Georgia, serif', fontStyle: 'italic', color: 'var(--sea-ink-soft)' }}
          >
            {previewData.description}
          </p>
        )}
      </div>

      {/* Slug editor */}
      <div className="rise-in mb-4" style={{ animationDelay: '60ms' }}>
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--sea-ink)]">
          <Pencil size={10} style={{ color: 'var(--lagoon)', opacity: 0.7 }} />
          Public URL
        </label>
        <div
          className="flex items-center overflow-hidden rounded-xl transition-all focus-within:ring-1"
          style={{
            border: '1px solid var(--line)',
            background: 'var(--surface-strong)',
            '--tw-ring-color': 'rgba(45,255,180,0.3)',
          } as React.CSSProperties}
        >
          <span className="flex-shrink-0 border-r px-3 py-2 text-xs text-[var(--sea-ink-soft)]" style={{ borderColor: 'var(--line)' }}>
            /f/
          </span>
          <input
            type="text"
            value={editableSlug}
            onChange={(e) => setEditableSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            className="flex-1 bg-transparent px-3 py-2 text-xs text-[var(--sea-ink)] outline-none"
          />
          <ExternalLink size={11} className="mr-3 flex-shrink-0 opacity-30" style={{ color: 'var(--sea-ink-soft)' }} />
        </div>
      </div>

      {/* Field contexts */}
      {previewData.field_contexts.length > 0 && (
        <div className="rise-in mb-5" style={{ animationDelay: '120ms' }}>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[var(--sea-ink)]">
            <Tag size={10} style={{ color: 'var(--lagoon)', opacity: 0.7 }} />
            Field contexts
          </p>
          <div className="flex flex-col gap-1.5">
            {previewData.field_contexts.map((fc, i) => (
              <div
                key={fc.notion_property}
                className="rise-in rounded-lg px-3 py-2.5"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  animationDelay: `${140 + i * 40}ms`,
                }}
              >
                <div className="mb-0.5 flex items-center gap-1.5">
                  <div className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--lagoon)', opacity: 0.6 }} />
                  <p className="text-[11px] font-semibold text-[var(--sea-ink)]">{fc.notion_property}</p>
                </div>
                <p className="pl-3 text-[11px] leading-relaxed text-[var(--sea-ink-soft)]">{fc.intent}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {publishError && (
        <div
          className="rise-in mb-4 rounded-lg px-3 py-2.5 text-xs"
          style={{ border: '1px solid rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.07)', color: '#f87171' }}
        >
          {publishError}
        </div>
      )}

      {/* Publish */}
      <button
        onClick={onPublish}
        disabled={isPublishing || !editableSlug}
        className="btn-lift-amber rise-in flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
        style={{ background: 'var(--palm)', color: 'var(--palm-text)', animationDelay: '200ms' }}
      >
        {isPublishing ? (
          <><Loader2 size={14} className="animate-spin" /> Publishing…</>
        ) : (
          <><CheckCircle2 size={14} /> Publish Form</>
        )}
      </button>
    </div>
  )
}
