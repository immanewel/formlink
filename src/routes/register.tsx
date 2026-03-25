import { createFileRoute, redirect, useRouter, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Mail, Lock, UserPlus, Loader2, Eye, EyeOff } from 'lucide-react'
import { z } from 'zod'
import { ID, createAdminClient } from '#/lib/appwrite'
import { getAuthUser, setSessionCookie } from '#/lib/auth'

// ─── Server function ──────────────────────────────────────────────────────────

const registerFn = createServerFn({ method: 'POST' })
  .inputValidator(z.object({
    email: z.string().email(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
  }))
  .handler(async ({ data }) => {
    const { account } = createAdminClient()
    await account.create(ID.unique(), data.email, data.password)
    const session = await account.createEmailPasswordSession(data.email, data.password)
    setSessionCookie(session.secret)
    return { success: true as const }
  })

// ─── Route ───────────────────────────────────────────────────────────────────

export const Route = createFileRoute('/register')({
  beforeLoad: async () => {
    const user = await getAuthUser()
    if (user) throw redirect({ to: '/dashboard' })
  },
  component: RegisterPage,
})

// ─── Component ───────────────────────────────────────────────────────────────

function RegisterPage() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const registerMutation = useMutation({
    mutationFn: () => registerFn({ data: { email, password } }),
    onSuccess: () => {
      setError(null)
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
      router.navigate({ to: '/dashboard' })
    },
    onError: (err: Error) => {
      const msg = err.message ?? ''
      if (msg.includes('already exists') || msg.includes('409')) {
        setError('An account with this email already exists.')
      } else if (msg.includes('8 characters') || msg.includes('password')) {
        setError('Password must be at least 8 characters.')
      } else {
        setError('Could not create account. Please try again.')
      }
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    registerMutation.mutate()
  }

  return (
    <main className="page-wrap flex min-h-[calc(100dvh-57px)] items-center px-4 py-14">
      <div className="island-shell rise-in mx-auto w-full max-w-sm rounded-2xl p-8">
        <p className="island-kicker mb-2">Creator access</p>
        <h1 className="display-title mb-6 text-2xl font-bold text-[var(--sea-ink)]">Create account</h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field
            label="Email" type="email" value={email} onChange={setEmail}
            placeholder="you@example.com" required icon={<Mail size={14} />}
          />
          <Field
            label="Password" type="password" value={password} onChange={setPassword}
            placeholder="Min. 8 characters" required icon={<Lock size={14} />}
            showPasswordToggle
          />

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
            disabled={registerMutation.isPending}
            className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            {registerMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
            {registerMutation.isPending ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--sea-ink-soft)]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium">Sign in</Link>
        </p>
      </div>
    </main>
  )
}

// ─── Field ────────────────────────────────────────────────────────────────────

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
