import { Link, Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getAuthUser, clearSessionCookie } from '#/lib/auth'

// ─── Server functions ─────────────────────────────────────────────────────────

export const getSessionFn = createServerFn().handler(async () => {
  return getAuthUser()
})

export const logoutFn = createServerFn({ method: 'POST' }).handler(() => {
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

  return (
    <div className="page-wrap px-4 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="island-kicker mb-1">Creator dashboard</p>
          <p className="text-sm text-[var(--sea-ink-soft)]">
            Signed in as{' '}
            <span className="font-medium text-[var(--sea-ink)]">{user.email}</span>
          </p>
        </div>
        <Link
          to="/dashboard/forms/new"
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold no-underline transition hover:opacity-90"
          style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
        >
          + New form
        </Link>
      </div>

      <Outlet />
    </div>
  )
}
