import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Mail, Lock, LogIn, Loader2, Eye, EyeOff } from 'lucide-react'
import { z } from 'zod'
import { createAdminClient } from '#/lib/appwrite'
import { clearSessionCookie, setSessionCookie, getAuthUser } from '#/lib/auth'

// ─── Server functions ─────────────────────────────────────────────────────────

const checkAuthFn = createServerFn().handler(async () => {
  return getAuthUser()
})

const loginFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({ email: z.string().email(), password: z.string().min(1) }))
  .handler(async ({ data }) => {
    const { account } = createAdminClient()
    const session = await account.createEmailPasswordSession(data.email, data.password)
    setSessionCookie(session.secret)
    return { success: true as const }
  })

export const logoutFn = createServerFn({ method: 'POST' }).handler(() => {
  clearSessionCookie()
  return { success: true as const }
})

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    const user = await checkAuthFn()
    if (user) throw redirect({ to: '/dashboard' })
  },
  component: LoginPage,
})

// ─── Component ───────────────────────────────────────────────────────────────

function LoginPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const loginMutation = useMutation({
    mutationFn: () => loginFn({ data: { email, password } }),
    onSuccess: () => {
      setError(null)
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
      router.navigate({ to: '/dashboard' })
    },
    onError: () => {
      setError('Invalid email or password.')
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    loginMutation.mutate()
  }

  return (
    <main className="page-wrap flex min-h-[calc(100dvh-57px)] items-center px-4 py-14">
      <div className="island-shell rise-in mx-auto w-full max-w-sm rounded-2xl p-8">
        <p className="island-kicker mb-2">Creator access</p>
        <h1 className="display-title mb-6 text-2xl font-bold text-[var(--sea-ink)]">Sign in</h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.com" required icon={<Mail size={14} />} />
          <Field label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" required icon={<Lock size={14} />} showPasswordToggle />

          {error && (
            <p
              className="rounded-lg px-3 py-2 text-sm"
              style={{
                border: '1px solid rgba(239,68,68,0.25)',
                background: 'rgba(239,68,68,0.08)',
                color: '#f87171',
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            {loginMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <LogIn size={14} />}
            {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--sea-ink-soft)]">
          No account? Create one in the{' '}
          <a href="https://appwrite.io" target="_blank" rel="noreferrer">Appwrite console</a>.
        </p>
      </div>
    </main>
  )
}

function Field({
  label, type, value, onChange, placeholder, required, icon, showPasswordToggle,
}: {
  label: string; type: string; value: string
  onChange: (v: string) => void; placeholder: string; required?: boolean
  icon?: React.ReactNode; showPasswordToggle?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const inputType = showPasswordToggle ? (visible ? 'text' : 'password') : type

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-[var(--sea-ink)]">{label}</label>
      <div className="relative flex items-center">
        {icon && (
          <span className="pointer-events-none absolute left-3.5" style={{ color: 'var(--sea-ink-soft)' }}>
            {icon}
          </span>
        )}
        <input
          type={inputType} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder} required={required}
          className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] py-2.5 text-sm text-[var(--sea-ink)] placeholder:text-[var(--sea-ink-soft)] outline-none transition focus:border-[rgba(45,255,180,0.45)] focus:bg-[var(--surface-strong)]"
          style={{ paddingLeft: icon ? '2.25rem' : '1rem', paddingRight: showPasswordToggle ? '2.5rem' : '1rem' }}
        />
        {showPasswordToggle && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute right-3.5 transition hover:opacity-70"
            style={{ color: 'var(--sea-ink-soft)' }}
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
      </div>
    </div>
  )
}
