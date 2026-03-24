import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowRight, LayoutDashboard, MessageSquare, Link2, Database, Sparkles, Zap, GitBranch, ShieldCheck, Layers, Code2, Server, Brain, BookOpen, CreditCard } from 'lucide-react'

export const Route = createFileRoute('/')({ component: Landing })

function Landing() {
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
            href="/f/consulting-intake"
            className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold no-underline transition hover:-translate-y-0.5"
            style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
          >
            Try the demo form
            <ArrowRight size={15} />
          </a>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold no-underline transition hover:-translate-y-0.5"
            style={{ border: '1px solid var(--chip-line)', background: 'var(--chip-bg)', color: 'var(--lagoon-deep)' }}
          >
            <LayoutDashboard size={14} />
            Creator dashboard
          </Link>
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
