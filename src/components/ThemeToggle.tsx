import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

type ThemeMode = 'light' | 'dark'

function getInitialMode(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  const stored = window.localStorage.getItem('theme')
  if (stored === 'light' || stored === 'dark') return stored
  return 'dark'
}

function applyThemeMode(mode: ThemeMode) {
  document.documentElement.classList.remove('light', 'dark')
  document.documentElement.classList.add(mode)
  document.documentElement.setAttribute('data-theme', mode)
  document.documentElement.style.colorScheme = mode
}

// Type shim — View Transitions API not yet in TS lib
type VT = { finished: Promise<void> }
const startTransition = (cb: () => void): VT | null => {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT }
  return doc.startViewTransition ? doc.startViewTransition(cb) : (cb(), null)
}

export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>('dark')

  useEffect(() => {
    const initialMode = getInitialMode()
    setMode(initialMode)
    applyThemeMode(initialMode)
  }, [])

  function toggleMode() {
    const nextMode: ThemeMode = mode === 'light' ? 'dark' : 'light'
    const resolvedNext = nextMode

    // Add .theme-dark on <html> before transition so the right keyframe fires
    if (resolvedNext === 'dark') {
      document.documentElement.classList.add('theme-dark')
    }

    const vt = startTransition(() => {
      setMode(nextMode)
      applyThemeMode(nextMode)
      window.localStorage.setItem('theme', nextMode)
    })

    vt?.finished.finally(() => {
      document.documentElement.classList.remove('theme-dark')
    })
  }

  return (
    <button
      type="button"
      onClick={toggleMode}
      aria-label={`Theme: ${mode}. Click to switch.`}
      title={`Theme: ${mode}. Click to switch.`}
      className="rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-[var(--sea-ink)] transition hover:-translate-y-0.5"
      style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', letterSpacing: '0.1em' }}
    >
      <span className="flex items-center gap-1.5">
        {mode === 'dark' ? <Moon size={12} /> : <Sun size={12} />}
        {mode === 'dark' ? 'Dark' : 'Light'}
      </span>
    </button>
  )
}
