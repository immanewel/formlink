import { Link, Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMutation } from '@tanstack/react-query'
import { getAuthUser, clearSessionCookie } from '#/lib/auth'

// ─── Server functions ─────────────────────────────────────────────────────────

export const getSessionFn = createServerFn().handler(async () => {
  return getAuthUser()
})

const logoutFn = createServerFn({ method: 'POST' }).handler(() => {
  clearSessionCookie()
  return { success: true as const }
})

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/dashboard')({
  beforeLoad: async () => {
    const user = await getSessionFn()
    if (!user) throw redirect({ to: '/login' })
    return { user }
  },
  component: DashboardLayout,
})

// ─── Layout ───────────────────────────────────────────────────────────────────

function DashboardLayout() {
  const { user } = Route.useRouteContext()
  const router = useRouter()

  const logoutMutation = useMutation({
    mutationFn: () => logoutFn(),
    onSuccess: () => router.navigate({ to: '/login' }),
  })

  return (
    <div className="page-wrap px-4 py-10">
      {/* Dashboard header bar */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="island-kicker mb-1">Creator dashboard</p>
          <p className="text-sm text-[var(--sea-ink-soft)]">
            Signed in as{' '}
            <span className="font-medium text-[var(--sea-ink)]">{user.email}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/dashboard/forms/new"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold no-underline transition hover:opacity-90"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            + New form
          </Link>
          <button
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            className="rounded-xl border border-[var(--line)] px-4 py-2 text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)] disabled:opacity-50"
          >
            {logoutMutation.isPending ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>

      <Outlet />
    </div>
  )
}
