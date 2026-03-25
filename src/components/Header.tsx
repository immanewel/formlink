import { Link, useRouter } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Home, LayoutDashboard, LogIn, LogOut } from 'lucide-react'
import { getSessionFn, logoutFn } from '#/routes/dashboard'
import ThemeToggle from './ThemeToggle'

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

  const logoutMutation = useMutation({
    mutationFn: () => logoutFn(),
    onSuccess: () => {
      queryClient.setQueryData(['current-user'], null)
      router.navigate({ to: '/login' })
    },
  })

  return (
    <header
      className="sticky top-0 z-50"
      style={{ borderBottom: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(16px)' }}
    >
      <nav className="page-wrap flex items-center gap-8 py-4">

        {/* Logo */}
        <Link to="/" className="flex flex-shrink-0 items-center gap-2.5 no-underline">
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

        {/* Nav */}
        <div className="ml-auto flex items-center gap-6">
          <div className="flex items-center gap-5">
            <Link to="/" className="nav-link" activeProps={{ className: 'nav-link is-active' }} activeOptions={{ exact: true }}>
              <NavItem icon={<Home size={13} />} label="Home" />
            </Link>
            {user && (
              <Link to="/dashboard" className="nav-link" activeProps={{ className: 'nav-link is-active' }}>
                <NavItem icon={<LayoutDashboard size={13} />} label="Dashboard" />
              </Link>
            )}
            {user && (
              <button
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                className="nav-link border-none bg-transparent p-0 disabled:opacity-40"
              >
                <NavItem icon={<LogOut size={13} />} label={logoutMutation.isPending ? 'Signing out…' : 'Sign out'} />
              </button>
            )}
            {!user && (
              <Link to="/login" className="nav-link" activeProps={{ className: 'nav-link is-active' }}>
                <NavItem icon={<LogIn size={13} />} label="Login" />
              </Link>
            )}
          </div>
          <ThemeToggle />
        </div>

      </nav>
    </header>
  )
}

function NavItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-1.5" style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
      {icon}
      {label}
    </span>
  )
}
