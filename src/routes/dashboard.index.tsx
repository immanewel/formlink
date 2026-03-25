import { Link, createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { Plus, FileText, ArrowRight, Inbox } from 'lucide-react'
import { DB_ID, SUBMISSIONS_COLLECTION, Query, createAdminClient } from '#/lib/appwrite'
import { getAuthUser } from '#/lib/auth'
import { getFormsByUser } from '#/lib/forms'
import type { Form } from '#/types'

type FormWithCount = Form & { submissionCount: number }

// ─── Server function ──────────────────────────────────────────────────────────

const getFormsFn = createServerFn().handler(async (): Promise<FormWithCount[]> => {
  const user = await getAuthUser()
  if (!user) throw new Error('UNAUTHORIZED')

  const forms = await getFormsByUser(user.$id)
  if (forms.length === 0) return []

  const { databases } = createAdminClient()
  const submissionsRes = await databases.listDocuments(DB_ID, SUBMISSIONS_COLLECTION, [
    Query.equal('form_id', forms.map((f) => f.$id)),
    Query.limit(5000),
  ])

  const counts = submissionsRes.documents.reduce<Record<string, number>>((acc, doc) => {
    const id = doc.form_id as string
    acc[id] = (acc[id] ?? 0) + 1
    return acc
  }, {})

  return forms.map((f) => ({ ...f, submissionCount: counts[f.$id] ?? 0 }))
})

// ─── Query options ────────────────────────────────────────────────────────────

const formsQueryOptions = queryOptions({
  queryKey: ['forms'] as const,
  queryFn: () => getFormsFn(),
  staleTime: 1000 * 30,
})

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/dashboard/')({
  loader: ({ context: { queryClient } }) =>
    queryClient.ensureQueryData(formsQueryOptions),
  component: DashboardIndex,
})

// ─── Component ───────────────────────────────────────────────────────────────

function DashboardIndex() {
  const { data: forms, isLoading } = useQuery(formsQueryOptions)

  if (isLoading) return <LoadingGrid />

  if (!forms || forms.length === 0) {
    return (
      <div className="island-shell rounded-2xl p-10 text-center">
        <p className="island-kicker mb-3">No forms yet</p>
        <h2 className="display-title mb-4 text-2xl font-bold text-[var(--sea-ink)]">
          Create your first form
        </h2>
        <p className="mb-6 text-sm text-[var(--sea-ink-soft)]">
          Connect a Notion database and let AI handle the intake conversation.
        </p>
        <a
          href="/dashboard/forms/new"
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold no-underline transition hover:opacity-90"
          style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
        >
          <Plus size={14} />
          New form
        </a>
      </div>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {forms.map((form) => (
        <FormCard key={form.$id} form={form} />
      ))}
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function FormCard({ form }: { form: FormWithCount }) {
  const isExpired = form.expires_at ? new Date(form.expires_at) < new Date() : false
  const status = !form.active ? 'Inactive' : isExpired ? 'Expired' : 'Active'
  const statusColor =
    status === 'Active'
      ? 'bg-[rgba(13,122,107,0.12)] text-[#0d7a6b]'
      : 'bg-[rgba(23,58,64,0.08)] text-[var(--sea-ink-soft)]'

  return (
    <Link
      to="/dashboard/forms/$id"
      params={{ id: form.$id }}
      className="island-shell feature-card block rounded-2xl p-5 no-underline transition hover:-translate-y-0.5"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold leading-tight text-[var(--sea-ink)]">
          <FileText size={14} style={{ color: 'var(--lagoon)', opacity: 0.7, flexShrink: 0 }} />
          {form.name}
        </h2>
        <span
          className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusColor}`}
        >
          {status}
        </span>
      </div>

      {form.description && (
        <p className="mb-3 line-clamp-2 text-xs text-[var(--sea-ink-soft)]">
          {form.description}
        </p>
      )}

      <div className="flex items-center justify-between text-xs text-[var(--sea-ink-soft)]">
        <span className="font-mono opacity-70">/f/{form.slug}</span>
        <span className="flex items-center gap-1 opacity-60">
          <Inbox size={11} />
          {form.submissionCount}
        </span>
      </div>
    </Link>
  )
}

function LoadingGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="island-shell animate-pulse rounded-2xl p-5"
          style={{ animationDelay: `${i * 100}ms` }}
        >
          <div className="mb-3 h-4 w-3/4 rounded bg-[var(--line)]" />
          <div className="mb-2 h-3 rounded bg-[var(--line)]" />
          <div className="h-3 w-2/3 rounded bg-[var(--line)]" />
        </div>
      ))}
    </div>
  )
}
