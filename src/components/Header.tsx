import { Link, useRouter } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Home, LayoutDashboard, LogOut, Menu, X } from 'lucide-react'
import { getSessionFn, logoutFn } from '#/routes/dashboard'
import { buildNotionOAuthUrlFn } from '#/routes/notion.callback'
import ThemeToggle from './ThemeToggle'
import type { AppwriteUser } from '#/types'

export const currentUserQueryOptions = {
  queryKey: ['current-user'] as const,
  queryFn: () => getSessionFn(),
  staleTime: 1000 * 60 * 5,
  retry: false,
}

export default function Header() {
  const { data: user } = useQuery(currentUserQueryOptions)
  const router = useRouter()
  const queryClient = useQueryClient()
  const [notionPending, setNotionPending] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  async function handleNotionSignIn() {
    setNotionPending(true)
    const url = await buildNotionOAuthUrlFn()
    window.location.href = url
  }

  const logoutMutation = useMutation({
    mutationFn: () => logoutFn(),
    onSuccess: () => {
      queryClient.setQueryData(['current-user'], null)
      router.navigate({ to: '/' })
    },
  })

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false)
  }, [router])

  return (
    <header
      className="sticky top-0 z-50"
      style={{ borderBottom: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(16px)' }}
    >
      <nav className="page-wrap flex items-center py-4">

        {/* Logo */}
        <Link to="/" className="flex flex-shrink-0 items-center gap-2.5 no-underline" onClick={() => setMobileOpen(false)}>
          <span
            className="flex h-7 w-7 items-center justify-center rounded-md"
            style={{ border: '1px solid var(--chip-line)', background: 'var(--chip-bg)' }}
          >
            <span style={{ fontFamily: 'Fraunces, Georgia, serif', fontStyle: 'italic', fontSize: '16px', color: 'var(--lagoon)', lineHeight: 1 }}>
              F
            </span>
          </span>
          <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: '11px', letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--sea-ink)' }}>
            Formlink
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="ml-auto hidden items-center gap-5 sm:flex">
          <Link to="/" className="nav-link" activeProps={{ className: 'nav-link is-active' }} activeOptions={{ exact: true }}>
            <NavItem icon={<Home size={13} />} label="Home" />
          </Link>

          {user && (
            <Link to="/dashboard" className="nav-link" activeProps={{ className: 'nav-link is-active' }}>
              <NavItem icon={<LayoutDashboard size={13} />} label="Dashboard" />
            </Link>
          )}

          {!user && (
            <button
              onClick={handleNotionSignIn}
              disabled={notionPending}
              className="nav-link border-none bg-transparent p-0 disabled:opacity-40"
            >
              <NavItem
                icon={notionPending ? <SpinnerIcon size={13} /> : <NotionIcon size={13} />}
                label={notionPending ? 'Redirecting…' : 'Sign in'}
              />
            </button>
          )}

          <ThemeToggle />

          {user && (
            <UserMenu
              user={user}
              onLogout={() => logoutMutation.mutate()}
              isLoggingOut={logoutMutation.isPending}
            />
          )}
        </div>

        {/* Mobile right: theme + burger (or avatar) */}
        <div className="ml-auto flex items-center gap-3 sm:hidden">
          <ThemeToggle />
          {user && (
            <UserMenu
              user={user}
              onLogout={() => logoutMutation.mutate()}
              isLoggingOut={logoutMutation.isPending}
            />
          )}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className="flex h-8 w-8 items-center justify-center rounded-lg transition hover:bg-[var(--link-bg-hover)]"
            style={{ color: 'var(--sea-ink-soft)' }}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

      </nav>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="sm:hidden"
          style={{ borderTop: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(16px)' }}
        >
          <div className="page-wrap flex flex-col py-3">
            <MobileLink to="/" icon={<Home size={15} />} label="Home" onClick={() => setMobileOpen(false)} />

            {user && (
              <MobileLink to="/dashboard" icon={<LayoutDashboard size={15} />} label="Dashboard" onClick={() => setMobileOpen(false)} />
            )}

            {!user && (
              <button
                onClick={() => { setMobileOpen(false); handleNotionSignIn() }}
                disabled={notionPending}
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition hover:bg-[var(--link-bg-hover)] disabled:opacity-40"
                style={{ color: 'var(--sea-ink-soft)' }}
              >
                {notionPending ? <SpinnerIcon size={15} /> : <NotionIcon size={15} />}
                {notionPending ? 'Redirecting…' : 'Sign in with Notion'}
              </button>
            )}

            {user && (
              <>
                <div className="my-2" style={{ height: '1px', background: 'var(--line)' }} />
                <button
                  onClick={() => { setMobileOpen(false); logoutMutation.mutate() }}
                  disabled={logoutMutation.isPending}
                  className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition hover:bg-[var(--link-bg-hover)] disabled:opacity-40"
                  style={{ color: 'var(--sea-ink-soft)' }}
                >
                  <LogOut size={15} />
                  {logoutMutation.isPending ? 'Signing out…' : 'Sign out'}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

// ─── MobileLink ───────────────────────────────────────────────────────────────

function MobileLink({ to, icon, label, onClick }: { to: string; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm no-underline transition hover:bg-[var(--link-bg-hover)]"
      style={{ color: 'var(--sea-ink-soft)' }}
      activeProps={{ style: { color: 'var(--sea-ink)' } }}
    >
      {icon}
      {label}
    </Link>
  )
}

// ─── UserMenu ─────────────────────────────────────────────────────────────────

function UserMenu({
  user,
  onLogout,
  isLoggingOut,
}: {
  user: AppwriteUser
  onLogout: () => void
  isLoggingOut: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  const initial = (user.name?.trim()?.[0] ?? user.email[0]).toUpperCase()
  const displayName = user.name?.trim() || user.email

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold transition hover:ring-2 hover:ring-offset-1 focus:outline-none"
        style={{
          background: 'var(--lagoon)',
          color: 'var(--palm-text)',
          fontFamily: 'Syne, sans-serif',
          letterSpacing: '0.04em',
        } as React.CSSProperties}
      >
        {initial}
      </button>

      {open && (
        <div
          className="absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-xl"
          style={{
            border: '1px solid var(--line)',
            background: 'var(--header-bg)',
            backdropFilter: 'blur(16px)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.18), 0 1px 0 var(--inset-glint) inset',
            animation: 'rise-in 180ms cubic-bezier(0.16,1,0.3,1) both',
          }}
        >
          {/* User info */}
          <div className="px-4 py-3.5" style={{ borderBottom: '1px solid var(--line)' }}>
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold"
                style={{ background: 'var(--lagoon)', color: 'var(--palm-text)', fontFamily: 'Syne, sans-serif' }}
              >
                {initial}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--sea-ink)]">{displayName}</p>
                {user.name?.trim() && (
                  <p className="truncate text-[10px] text-[var(--sea-ink-soft)]">{user.email}</p>
                )}
              </div>
            </div>
          </div>

          {/* Notion connected */}
          <div className="px-4 py-2.5" style={{ borderBottom: '1px solid var(--line)' }}>
            <div className="flex items-center gap-2">
              <NotionIcon size={12} />
              <span className="text-xs text-[var(--sea-ink-soft)]">Notion connected</span>
              <div className="ml-auto h-1.5 w-1.5 rounded-full" style={{ background: 'var(--lagoon)' }} />
            </div>
          </div>

          {/* Actions */}
          <div className="py-1.5">
            <DropdownLink to="/dashboard" icon={<LayoutDashboard size={13} />} label="Dashboard" onClick={() => setOpen(false)} />
          </div>

          {/* Sign out */}
          <div className="py-1.5" style={{ borderTop: '1px solid var(--line)' }}>
            <button
              onClick={() => { setOpen(false); onLogout() }}
              disabled={isLoggingOut}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-xs transition hover:bg-[var(--link-bg-hover)] disabled:opacity-40"
              style={{ color: 'var(--sea-ink-soft)' }}
            >
              <LogOut size={13} />
              {isLoggingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function DropdownLink({ to, icon, label, onClick }: { to: string; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2.5 px-4 py-2 text-xs no-underline transition hover:bg-[var(--link-bg-hover)]"
      style={{ color: 'var(--sea-ink-soft)' }}
    >
      {icon}
      {label}
    </Link>
  )
}

// ─── Shared ───────────────────────────────────────────────────────────────────

function NavItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-1.5" style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
      {icon}
      {label}
    </span>
  )
}

function NotionIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.14c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
    </svg>
  )
}

function SpinnerIcon({ size = 16 }: { size?: number }) {
  return <span className="animate-spin" style={{ display: 'inline-block', width: size, height: size, border: '1.5px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%' }} />
}
