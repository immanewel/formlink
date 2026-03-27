import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { z } from 'zod'
import { Copy, ExternalLink, Power, Trash2, Tag, Inbox, Loader2, ArrowLeft, Save } from 'lucide-react'
import { DB_ID, FORMS_COLLECTION, createAdminClient } from '#/lib/appwrite'
import { getAuthUser } from '#/lib/auth'
import { getFormsByUser, getSubmissionsByForm } from '#/lib/forms'
import type { Form, Submission } from '#/types'

// ─── Server functions ─────────────────────────────────────────────────────────

const getFormDetailFn = createServerFn()
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')

    const forms = await getFormsByUser(user.$id)
    const form = forms.find((f) => f.$id === data.id)
    if (!form) throw new Error('NOT_FOUND')

    const submissions = await getSubmissionsByForm(form.$id)
    return { form, submissions }
  })

const toggleFormActiveFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string(), active: z.boolean() }))
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')
    const { databases } = createAdminClient()
    await databases.updateDocument(DB_ID, FORMS_COLLECTION, data.id, { active: data.active })
    return { success: true as const }
  })

const deleteFormFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')
    const { databases } = createAdminClient()
    await databases.deleteDocument(DB_ID, FORMS_COLLECTION, data.id)
    return { success: true as const }
  })

const updateFormFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({
    id: z.string(),
    slug: z.string().min(1),
    expires_at: z.string().nullable(),
  }))
  .handler(async ({ data }) => {
    const user = await getAuthUser()
    if (!user) throw new Error('UNAUTHORIZED')
    const { databases } = createAdminClient()
    await databases.updateDocument(DB_ID, FORMS_COLLECTION, data.id, {
      slug: data.slug,
      expires_at: data.expires_at ?? null,
    })
    return { success: true as const }
  })

// ─── Query options factory ────────────────────────────────────────────────────

const formDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['form-detail', id] as const,
    queryFn: () => getFormDetailFn({ data: { id } }),
    staleTime: 1000 * 30,
  })

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/dashboard/forms/$id')({
  loader: ({ context: { queryClient }, params }) =>
    queryClient.ensureQueryData(formDetailQueryOptions(params.id)),
  component: FormDetailPage,
})

// ─── Component ───────────────────────────────────────────────────────────────

function FormDetailPage() {
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery(formDetailQueryOptions(id))

  const [slug, setSlug] = useState('')
  const [expiresAt, setExpiresAt] = useState('')

  const updateMutation = useMutation({
    mutationFn: () => updateFormFn({ data: {
      id,
      slug: editSlug,
      expires_at: expiresAt || null,
    }}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['form-detail', id] }),
  })

  const toggleMutation = useMutation({
    mutationFn: (active: boolean) => toggleFormActiveFn({ data: { id, active } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['form-detail', id] }),
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteFormFn({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      navigate({ to: '/dashboard' })
    },
  })

  if (isLoading) return <LoadingSkeleton />
  if (!data) return null

  const { form, submissions } = data

  // Initialise edit fields from server data on first render
  const editSlug = slug || form.slug
  const editExpiresAt = expiresAt || (form.expires_at ? form.expires_at.slice(0, 16) : '')
  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/f/${form.slug}`
    : `/f/${form.slug}`
  const isExpired = form.expires_at ? new Date(form.expires_at) < new Date() : false

  return (
    <div className="page-wrap mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      {/* Back link */}
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 self-start no-underline transition hover:opacity-70"
        style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--sea-ink-soft)' }}
      >
        <ArrowLeft size={12} />
        All forms
      </Link>

      {/* Form meta card */}
      <div className="island-shell rise-in rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="island-kicker mb-1">Form</p>
            <h1 className="text-xl font-bold text-[var(--sea-ink)]">{form.name}</h1>
          </div>
          <StatusBadge form={form} isExpired={isExpired} />
        </div>

        {form.description && (
          <p className="mb-4 text-sm text-[var(--sea-ink-soft)]">{form.description}</p>
        )}

        {/* Shareable link */}
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5">
          <span className="flex-1 break-all font-mono text-xs text-[var(--sea-ink-soft)]">
            {shareUrl}
          </span>
          <button
            onClick={() => navigator.clipboard.writeText(shareUrl)}
            className="flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-medium text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)]"
          >
            <Copy size={11} />
            Copy
          </button>
          <a
            href={`/f/${form.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-medium text-[var(--lagoon-deep)] no-underline transition hover:bg-[var(--link-bg-hover)]"
          >
            <ExternalLink size={11} />
            Open
          </a>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => toggleMutation.mutate(!form.active)}
            disabled={toggleMutation.isPending}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-medium text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)] disabled:opacity-50"
          >
            {toggleMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Power size={13} />}
            {form.active ? 'Deactivate' : 'Activate'}
          </button>
          <button
            onClick={() => {
              if (confirm('Delete this form? This cannot be undone.')) deleteMutation.mutate()
            }}
            disabled={deleteMutation.isPending}
            className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          >
            {deleteMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
            {deleteMutation.isPending ? 'Deleting…' : 'Delete form'}
          </button>
        </div>
      </div>

      {/* Settings */}
      <div className="island-shell rounded-2xl p-6">
        <p className="island-kicker mb-4">Settings</p>
        <div className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--sea-ink)]">Slug</label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--sea-ink-soft)]">/f/</span>
              <input
                value={editSlug}
                onChange={(e) => setSlug(e.target.value)}
                className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--sea-ink)] outline-none focus:border-[var(--lagoon)]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--sea-ink)]">
              Expires at <span className="font-normal text-[var(--sea-ink-soft)]">(leave empty for no expiry)</span>
            </label>
            <input
              type="datetime-local"
              value={editExpiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--sea-ink)] outline-none focus:border-[var(--lagoon)]"
            />
          </div>
          <div>
            <button
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-medium text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)] disabled:opacity-50"
            >
              {updateMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {updateMutation.isPending ? 'Saving…' : 'Save'}
            </button>
            {updateMutation.isSuccess && (
              <span className="ml-3 text-xs text-[#0d7a6b]">Saved</span>
            )}
            {updateMutation.isError && (
              <span className="ml-3 text-xs text-red-500">
                {(updateMutation.error as Error).message.includes('unique')
                  ? 'Slug already taken — try another'
                  : 'Save failed'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Field contexts */}
      {Array.isArray(form.field_contexts) && form.field_contexts.length > 0 && (
        <div className="island-shell rounded-2xl p-6">
          <p className="island-kicker mb-3 flex items-center gap-1.5"><Tag size={11} />Field contexts</p>
          <div className="flex flex-col gap-2">
            {(form.field_contexts as { notion_property: string; intent: string }[]).map((fc) => (
              <div key={fc.notion_property} className="flex gap-3 text-sm">
                <span className="min-w-[140px] font-medium text-[var(--sea-ink)]">
                  {fc.notion_property}
                </span>
                <span className="text-[var(--sea-ink-soft)]">{fc.intent}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submissions */}
      <div className="island-shell rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="island-kicker flex items-center gap-1.5"><Inbox size={11} />Submissions</p>
          <span className="text-sm font-semibold text-[var(--sea-ink)]">
            {submissions.length} total
          </span>
        </div>

        {submissions.length === 0 ? (
          <p className="text-sm text-[var(--sea-ink-soft)]">
            No submissions yet. Share the link above to start collecting responses.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {submissions.map((sub: Submission) => (
              <SubmissionRow key={sub.$id} submission={sub} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatusBadge({ form, isExpired }: { form: Form; isExpired: boolean }) {
  const label = !form.active ? 'Inactive' : isExpired ? 'Expired' : 'Active'
  const cls =
    label === 'Active'
      ? 'bg-[rgba(13,122,107,0.12)] text-[#0d7a6b]'
      : 'bg-[rgba(23,58,64,0.08)] text-[var(--sea-ink-soft)]'
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${cls}`}>
      {label}
    </span>
  )
}

function SubmissionRow({ submission }: { submission: Submission }) {
  const date = new Date(submission.$createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <div className="flex items-center justify-between rounded-xl border border-[var(--line)] px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <span
          className={`h-2 w-2 rounded-full ${submission.completed ? 'bg-[#0d7a6b]' : 'bg-[var(--sea-ink-soft)]'}`}
        />
        <span className="font-mono text-xs text-[var(--sea-ink-soft)]">
          {submission.$id.slice(0, 8)}…
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs text-[var(--sea-ink-soft)]">{date}</span>
        {submission.notion_page_id && (
          <a
            href={submission.notion_page_id}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-lg border border-[var(--line)] px-2 py-0.5 text-xs text-[var(--lagoon-deep)] no-underline transition hover:bg-[var(--link-bg-hover)]"
          >
            <ExternalLink size={10} />
            Notion
          </a>
        )}
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="page-wrap mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      {[1, 2].map((i) => (
        <div key={i} className="island-shell animate-pulse rounded-2xl p-6">
          <div className="mb-3 h-5 w-1/3 rounded bg-[var(--line)]" />
          <div className="mb-2 h-3 rounded bg-[var(--line)]" />
          <div className="h-3 w-2/3 rounded bg-[var(--line)]" />
        </div>
      ))}
    </div>
  )
}
