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
  component: () => <Outlet />,
})
