import { Link, createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { FileText, ArrowRight, Inbox, Database, Plus, Loader2 } from 'lucide-react'
import { DB_ID, SUBMISSIONS_COLLECTION, Query, createAdminClient, getNotionToken } from '#/lib/appwrite'
import { getAuthUser } from '#/lib/auth'
import { getFormsByUser } from '#/lib/forms'
import { getNotionDatabases } from '#/lib/notion'
import { buildNotionOAuthUrlFn } from '#/routes/notion.callback'
import type { Form, NotionProperty } from '#/types'
import type { NotionDatabase } from '#/lib/notion'

type FormWithCount = Form & { submissionCount: number }
type NotionDatabaseWithForm = NotionDatabase & { existingFormId: string | null }

type DashboardData = {
  notionConnected: boolean
  databases: NotionDatabaseWithForm[]
  forms: FormWithCount[]
}

// ─── Server function ──────────────────────────────────────────────────────────

const getDashboardDataFn = createServerFn().handler(async (): Promise<DashboardData> => {
  const user = await getAuthUser()
  if (!user) throw new Error('UNAUTHORIZED')

  const [forms, notionToken] = await Promise.all([
    getFormsByUser(user.$id),
    getNotionToken(user.$id),
  ])

  // Fetch submission counts
  let submissionCounts: Record<string, number> = {}
  if (forms.length > 0) {
    const { databases } = createAdminClient()
    const submissionsRes = await databases.listDocuments(DB_ID, SUBMISSIONS_COLLECTION, [
      Query.equal('form_id', forms.map((f) => f.$id)),
      Query.limit(5000),
    ])
    submissionCounts = submissionsRes.documents.reduce<Record<string, number>>((acc, doc) => {
      const id = doc.form_id as string
      acc[id] = (acc[id] ?? 0) + 1
      return acc
    }, {})
  }

  const formsWithCount: FormWithCount[] = forms.map((f) => ({
    ...f,
    submissionCount: submissionCounts[f.$id] ?? 0,
  }))

  // Fetch Notion databases if connected
  let databases: NotionDatabaseWithForm[] = []

  if (notionToken) {
    const notionDbs = await getNotionDatabases(notionToken)
    databases = notionDbs.map((db) => {
      const existingForm = forms.find((f) => f.notion_database_id === db.id)
      return { ...db, existingFormId: existingForm?.$id ?? null }
    })
  }

  return {
    notionConnected: !!notionToken,
    databases,
    forms: formsWithCount,
  }
})

// ─── Query options ────────────────────────────────────────────────────────────

const dashboardQueryOptions = queryOptions({
  queryKey: ['dashboard'] as const,
  queryFn: () => getDashboardDataFn(),
  staleTime: 1000 * 30,
})

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/dashboard/')({
  loader: ({ context: { queryClient } }) =>
    queryClient.ensureQueryData(dashboardQueryOptions),
  component: DashboardIndex,
})

// ─── Component ───────────────────────────────────────────────────────────────

function DashboardIndex() {
  const { data, isLoading } = useQuery(dashboardQueryOptions)

  if (isLoading) return <LoadingSkeleton />

  return (
    <div className="page-wrap flex flex-col gap-12 px-4 py-10">
      <NotionDatabasesSection
        notionConnected={data?.notionConnected ?? false}
        databases={data?.databases ?? []}
      />
      <FormsSection forms={data?.forms ?? []} />
    </div>
  )
}

// ─── Notion Databases Section ─────────────────────────────────────────────────

function NotionDatabasesSection({
  notionConnected,
  databases,
}: {
  notionConnected: boolean
  databases: NotionDatabaseWithForm[]
}) {
  const [notionPending, setNotionPending] = useState(false)

  async function handleConnectNotion() {
    setNotionPending(true)
    const url = await buildNotionOAuthUrlFn()
    window.location.href = url
  }

  return (
    <div>
      <p className="island-kicker mb-4">Your Notion Databases</p>

      {!notionConnected && (
        <div className="island-shell rounded-2xl p-8 text-center">
          <Database size={24} className="mx-auto mb-3" style={{ color: 'var(--lagoon)', opacity: 0.5 }} />
          <p className="mb-1 text-sm font-medium text-[var(--sea-ink)]">Connect your Notion workspace</p>
          <p className="mb-5 text-xs text-[var(--sea-ink-soft)]">
            Sign in with Notion to see your databases and create forms.
          </p>
          <button
            onClick={handleConnectNotion}
            disabled={notionPending}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            {notionPending ? <Loader2 size={14} className="animate-spin" /> : <NotionIcon size={14} />}
            {notionPending ? 'Redirecting…' : 'Connect Notion'}
          </button>
        </div>
      )}

      {notionConnected && databases.length === 0 && (
        <div className="island-shell rounded-2xl p-8 text-center">
          <p className="mb-1 text-sm font-medium text-[var(--sea-ink)]">No databases found</p>
          <p className="text-xs text-[var(--sea-ink-soft)]">
            Open Notion and share at least one database with the Formlink integration.
          </p>
        </div>
      )}

      {notionConnected && databases.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {databases.map((db) => (
            <DatabaseCard key={db.id} db={db} />
          ))}
        </div>
      )}
    </div>
  )
}

function DatabaseCard({ db }: { db: NotionDatabaseWithForm }) {
  return (
    <div className="island-shell feature-card flex flex-col rounded-2xl p-5">
      <div className="mb-3 flex items-center gap-2.5">
        {db.icon ? (
          <span className="text-xl leading-none">{db.icon}</span>
        ) : (
          <Database size={16} style={{ color: 'var(--lagoon)', opacity: 0.6, flexShrink: 0 }} />
        )}
        <h2 className="truncate text-sm font-semibold leading-tight text-[var(--sea-ink)]">
          {db.name}
        </h2>
      </div>

      <p className="mb-4 text-xs text-[var(--sea-ink-soft)]">
        {db.property_count} {db.property_count === 1 ? 'property' : 'properties'}
      </p>

      <div className="mt-auto">
        {db.existingFormId ? (
          <Link
            to="/dashboard/forms/$id"
            params={{ id: db.existingFormId }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold no-underline transition hover:opacity-80"
            style={{ border: '1px solid var(--line)', background: 'var(--surface-strong)', color: 'var(--sea-ink)' }}
          >
            View Forms
            <ArrowRight size={11} />
          </Link>
        ) : (
          <Link
            to="/dashboard/forms/new"
            search={{ dbId: db.id, dbName: db.name }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold no-underline transition hover:opacity-90"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            <Plus size={11} />
            Create Form
          </Link>
        )}
      </div>
    </div>
  )
}

// ─── Forms Section ────────────────────────────────────────────────────────────

function FormsSection({ forms }: { forms: FormWithCount[] }) {
  return (
    <div>
      <p className="island-kicker mb-4">Your Forms</p>

      {forms.length === 0 ? (
        <p className="text-sm text-[var(--sea-ink-soft)]">
          No forms yet. Select a Notion database above to create your first form.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {forms.map((form) => (
            <FormCard key={form.$id} form={form} />
          ))}
        </div>
      )}
    </div>
  )
}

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

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function LoadingSkeleton() {
  return (
    <div className="page-wrap flex flex-col gap-12 px-4 py-10">
      <div>
        <div className="mb-4 h-3 w-40 animate-pulse rounded bg-[var(--line)]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="island-shell animate-pulse rounded-2xl p-5"
              style={{ animationDelay: `${i * 100}ms` }}
            >
              <div className="mb-3 h-4 w-3/4 rounded bg-[var(--line)]" />
              <div className="mb-4 h-3 w-1/3 rounded bg-[var(--line)]" />
              <div className="h-8 rounded-xl bg-[var(--line)]" />
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-4 h-3 w-24 animate-pulse rounded bg-[var(--line)]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2].map((i) => (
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
      </div>
    </div>
  )
}

function NotionIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.14c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
    </svg>
  )
}
