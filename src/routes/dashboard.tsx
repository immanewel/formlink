import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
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
    if (!user) throw redirect({ to: '/' })
    return { user }
  },
  component: DashboardLayout,
})

// ─── Layout ───────────────────────────────────────────────────────────────────

function DashboardLayout() {
  const { user } = Route.useRouteContext()

  return (
    <div className="page-wrap px-4 py-10">
      <div className="mb-8">
        <p className="island-kicker mb-1">Creator dashboard</p>
        <p className="text-sm text-[var(--sea-ink-soft)]">
          Signed in as{' '}
          <span className="font-medium text-[var(--sea-ink)]">{user.email}</span>
        </p>
      </div>

      <Outlet />
    </div>
  )
}
