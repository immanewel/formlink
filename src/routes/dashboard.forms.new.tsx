import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Plus, Loader2, Tag } from 'lucide-react'
import { z } from 'zod'
import { DB_ID, ID, FORMS_COLLECTION, createAdminClient } from '#/lib/appwrite'
import { getAuthUser } from '#/lib/auth'
import { DEMO_SCHEMA } from '#/types'
import type { FieldContext } from '#/types'

// ─── Server function ──────────────────────────────────────────────────────────

const createFormFn = createServerFn({ method: 'POST' })
  .inputValidator(
    z.object({
      name: z.string().min(1),
      description: z.string(),
      notion_database_id: z.string().min(1),
      field_contexts: z.array(
        z.object({ notion_property: z.string(), intent: z.string() }),
      ),
    }),
  )
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')

    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')

    const { databases } = createAdminClient()
    const doc = await databases.createDocument(DB_ID, FORMS_COLLECTION, ID.unique(), {
      user_id: user.$id,
      slug,
      name: data.name,
      description: data.description,
      notion_database_id: data.notion_database_id,
      field_contexts: JSON.stringify(data.field_contexts),
      collect_location: false,
      allow_file_upload: false,
      expires_at: null,
      active: true,
    })

    return { id: doc.$id as string, slug: slug as string }
  })

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/dashboard/forms/new')({
  component: NewFormPage,
})

// ─── Component ───────────────────────────────────────────────────────────────

const DEMO_DB_ID = '28380e7771984efd805f8997aa97f90c'

function NewFormPage() {
  const router = useRouter()
  const [name, setName] = useState('Consulting Intake')
  const [description, setDescription] = useState(
    'AI-powered consulting intake for new leads. Qualify prospects and route them appropriately.',
  )
  const [notionDbId, setNotionDbId] = useState(DEMO_DB_ID)
  const [fieldContexts, setFieldContexts] = useState<FieldContext[]>([
    { notion_property: 'Organization', intent: 'Understand if startup, enterprise, or NGO — affects service tier' },
    { notion_property: 'Project Type', intent: 'Determine if we can help — we specialize in data systems and AI' },
    { notion_property: 'Current Challenge', intent: 'Get specific about what is broken — vague answers need follow-up' },
    { notion_property: 'Budget Range', intent: 'Qualify the lead — below $5K is self-serve tier' },
    { notion_property: 'Timeline', intent: 'Urgent projects get priority routing' },
    { notion_property: 'How They Found Us', intent: 'Track marketing channels — optional, skip if conversation is flowing' },
  ])

  const createMutation = useMutation({
    mutationFn: () =>
      createFormFn({
        data: { name, description, notion_database_id: notionDbId, field_contexts: fieldContexts },
      }),
    onSuccess: (result) => {
      router.navigate({ to: '/dashboard/forms/$id', params: { id: result.id } })
    },
  })

  function updateContext(property: string, intent: string) {
    setFieldContexts((prev) =>
      prev.map((fc) => (fc.notion_property === property ? { ...fc, intent } : fc)),
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    createMutation.mutate()
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="island-shell rise-in rounded-2xl p-8">
        <p className="island-kicker mb-2">New form</p>
        <h1 className="display-title mb-6 text-2xl font-bold text-[var(--sea-ink)]">
          Connect a Notion database
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <FormField label="Form name" required>
            <input
              type="text" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Consulting intake" required className={inputCls}
            />
          </FormField>

          <FormField label="Description" hint="Shown to AI as context for asking questions.">
            <textarea
              value={description} onChange={(e) => setDescription(e.target.value)}
              rows={2} placeholder="Describe the purpose of this form…" className={inputCls}
            />
          </FormField>

          <FormField label="Notion database ID" required hint="Found in the DB URL after notion.so/…">
            <input
              type="text" value={notionDbId} onChange={(e) => setNotionDbId(e.target.value)}
              placeholder="28380e7771984efd805f…" required className={`${inputCls} font-mono text-xs`}
            />
          </FormField>

          {/* Field contexts */}
          <div>
            <p className="mb-3 flex items-center gap-2 text-sm font-medium text-[var(--sea-ink)]">
              <Tag size={13} style={{ color: 'var(--lagoon)', opacity: 0.8 }} />
              Field contexts
              <span className="font-normal text-[var(--sea-ink-soft)]">— tell the AI why each field matters</span>
            </p>
            <div className="flex flex-col gap-3">
              {DEMO_SCHEMA.map((prop) => {
                const ctx = fieldContexts.find((fc) => fc.notion_property === prop.name)
                return (
                  <div key={prop.name} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="min-w-[130px] text-xs font-medium text-[var(--sea-ink)]">
                        {prop.name}
                      </span>
                      <span className="rounded-full border border-[var(--line)] px-1.5 py-0.5 text-[10px] text-[var(--sea-ink-soft)]">
                        {prop.type}
                      </span>
                    </div>
                    <input
                      type="text" value={ctx?.intent ?? ''}
                      onChange={(e) => updateContext(prop.name, e.target.value)}
                      placeholder="Why should the AI ask about this? (optional)"
                      className={`${inputCls} text-xs`}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          {createMutation.isError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {(createMutation.error as Error).message}
            </p>
          )}

          <button
            type="submit" disabled={createMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            {createMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            {createMutation.isPending ? 'Creating…' : 'Create form'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const inputCls =
  'w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)] outline-none transition focus:border-[rgba(50,143,151,0.5)] focus:bg-[var(--surface-strong)]'

function FormField({
  label, hint, required, children,
}: {
  label: string; hint?: string; required?: boolean; children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-[var(--sea-ink)]">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {hint && <p className="text-xs text-[var(--sea-ink-soft)]">{hint}</p>}
      {children}
    </div>
  )
}
