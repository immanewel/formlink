import { Link, createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ArrowRight, LayoutDashboard, MessageSquare, Link2, Database, Sparkles, Zap, GitBranch, ShieldCheck, Layers, Code2, Server, Brain, BookOpen, CreditCard, Loader2 } from 'lucide-react'
import { currentUserQueryOptions } from '#/components/Header'
import { buildNotionOAuthUrlFn } from '#/routes/notion.callback'

export const Route = createFileRoute('/')({ component: Landing })

function Landing() {
  const { data: user } = useQuery(currentUserQueryOptions)
  const [notionPending, setNotionPending] = useState(false)

  async function handleGetStarted() {
    setNotionPending(true)
    const url = await buildNotionOAuthUrlFn()
    window.location.href = url
  }

  return (
    <main className="page-wrap px-4 pb-24 pt-16">

      {/* ── Hero ───────────────────────────────────────────────────────────── */}
      <section className="rise-in relative mb-24">

        {/* Ambient orb */}
        <div
          className="pointer-events-none absolute"
          style={{
            top: '-80px',
            left: '-120px',
            width: '500px',
            height: '400px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(45,255,180,0.07), transparent 65%)',
            filter: 'blur(2px)',
          }}
        />

        <p className="island-kicker relative z-10 mb-8">Formlink — Phase 0</p>

        <h1
          className="relative z-10 mb-8 leading-[0.88] tracking-tight"
          style={{
            fontFamily: 'Syne, sans-serif',
            fontWeight: 800,
            fontSize: 'clamp(3.2rem, 9.5vw, 7.5rem)',
            color: 'var(--sea-ink)',
          }}
        >
          Forms that
          <br />
          <em
            style={{
              fontFamily: 'Fraunces, Georgia, serif',
              fontStyle: 'italic',
              fontWeight: 400,
              color: 'var(--lagoon)',
              fontSize: '0.95em',
            }}
          >
            actually listen.
          </em>
        </h1>

        <p
          className="relative z-10 mb-10 max-w-lg text-base leading-relaxed"
          style={{ color: 'var(--sea-ink-soft)' }}
        >
          Replace static 20-field forms with a 3-minute AI conversation.
          Structured data lands directly in your Notion workspace — no exports, no copy-paste.
        </p>

        <div className="relative z-10 flex flex-wrap gap-3">
          <a
            href="/f/enterprise-software-dev-intake"
            className="btn-lift-amber inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold no-underline"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            Try the demo form
            <ArrowRight size={15} />
          </a>

          {user ? (
            <Link
              to="/dashboard"
              className="btn-lift-glass inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold no-underline"
              style={{ border: '1px solid var(--chip-line)', background: 'var(--chip-bg)', color: 'var(--lagoon-deep)' }}
            >
              <LayoutDashboard size={14} />
              Open Dashboard
            </Link>
          ) : (
            <button
              onClick={handleGetStarted}
              disabled={notionPending}
              className="btn-lift-glass inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-60"
              style={{ border: '1px solid var(--chip-line)', background: 'var(--chip-bg)', color: 'var(--lagoon-deep)' }}
            >
              {notionPending ? <Loader2 size={14} className="animate-spin" /> : <NotionIcon size={14} />}
              {notionPending ? 'Redirecting…' : 'Get Started with Notion'}
            </button>
          )}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section className="mb-24">
        <p className="island-kicker mb-12">How it works</p>
        <div className="grid gap-0 sm:grid-cols-3">
          {[
            ['01', 'Describe your form', 'Tell the AI what you need — client onboarding, field survey, consulting intake. No drag-and-drop builder.', <MessageSquare size={16} />],
            ['02', 'Share the link', 'Anyone can respond at /f/your-slug. No account needed for respondents.', <Link2 size={16} />],
            ['03', 'Data lands in Notion', 'Claude collects answers conversationally, then writes structured data directly into your Notion database via MCP.', <Database size={16} />],
          ].map(([num, title, desc, icon], i) => (
            <article
              key={num as string}
              className="rise-in py-8 pr-8"
              style={{ borderTop: '1px solid var(--line)', animationDelay: `${i * 80 + 60}ms` }}
            >
              <div className="mb-5 flex items-center justify-between">
                <span
                  style={{ fontFamily: 'DM Mono, monospace', fontSize: '2.8rem', fontWeight: 400, lineHeight: 1, color: 'var(--lagoon)', opacity: 0.5 }}
                >
                  {num as string}
                </span>
                <span style={{ color: 'var(--lagoon)', opacity: 0.5 }}>{icon as React.ReactNode}</span>
              </div>
              <h2 className="mb-3 text-base font-semibold" style={{ color: 'var(--sea-ink)' }}>{title as string}</h2>
              <p className="m-0 text-sm leading-relaxed" style={{ color: 'var(--sea-ink-soft)' }}>{desc as string}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Differentiators ──────────────────────────────────────────────── */}
      <section className="mb-24">
        <p className="island-kicker mb-12">Why it's different</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Creator context', 'Add intent per field — the AI asks purposeful, contextual follow-ups that actually matter.', <Sparkles size={14} />],
            ['MCP at runtime', 'Claude connects to Notion MCP server live during the conversation. Real tool calls, no webhooks.', <Zap size={14} />],
            ['Adaptive branching', 'A 5-field form becomes 2 turns for simple cases, 10 for complex ones. No rules engine.', <GitBranch size={14} />],
            ['Server-side keys', 'Your Anthropic + Notion tokens never reach the browser. Zero client-side exposure.', <ShieldCheck size={14} />],
          ].map(([title, desc, icon], i) => (
            <article
              key={title as string}
              className="island-shell feature-card rise-in rounded-xl p-5"
              style={{ animationDelay: `${i * 60 + 300}ms` }}
            >
              <div className="mb-3 flex items-center gap-2" style={{ color: 'var(--lagoon)', opacity: 0.7 }}>
                {icon as React.ReactNode}
              </div>
              <h3 className="mb-2 text-sm font-semibold" style={{ color: 'var(--sea-ink)' }}>{title as string}</h3>
              <p className="m-0 text-xs leading-relaxed" style={{ color: 'var(--sea-ink-soft)' }}>{desc as string}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Stack ────────────────────────────────────────────────────────── */}
      <section
        className="rise-in flex flex-wrap items-center gap-3 rounded-xl p-6"
        style={{ border: '1px solid var(--line)', background: 'var(--surface)', animationDelay: '500ms' }}
      >
        <p className="island-kicker mr-4 flex-shrink-0">Stack</p>
        {[
          ['TanStack Start', <Layers size={11} />],
          ['TypeScript', <Code2 size={11} />],
          ['Appwrite', <Server size={11} />],
          ['Anthropic Claude', <Brain size={11} />],
          ['Notion MCP', <BookOpen size={11} />],
          ['Paddle (Phase 2)', <CreditCard size={11} />],
        ].map(([tag, icon]) => (
          <span
            key={tag as string}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5"
            style={{
              fontFamily: 'DM Mono, monospace',
              fontSize: '10px',
              letterSpacing: '0.06em',
              border: '1px solid var(--line)',
              background: 'var(--surface-strong)',
              color: 'var(--sea-ink)',
            }}
          >
            <span style={{ color: 'var(--lagoon)', opacity: 0.75 }}>{icon as React.ReactNode}</span>
            {tag as string}
          </span>
        ))}
      </section>

    </main>
  )
}

function NotionIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.14c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
    </svg>
  )
}
