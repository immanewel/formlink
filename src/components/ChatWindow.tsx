import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Send, CheckCircle2, MessageSquare, Sparkles, ArrowLeft } from 'lucide-react'
import type { ChatMessage, Form } from '#/types'

type Props = {
  form: Form
  history: ChatMessage[]
  isLoading: boolean
  isComplete: boolean
  onSend: (message: string) => void
  showBackToDashboard?: boolean
}

export default function ChatWindow({ form, history, isLoading, isComplete, onSend, showBackToDashboard }: Props) {
  const [input, setInput] = useState('')
  const [inputFocused, setInputFocused] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const isWelcome = history.length === 0 && !isLoading

  useEffect(() => {
    if (isWelcome) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, isLoading, isWelcome])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Auto-resize textarea as user types
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }, [input])

  function handleSend() {
    const msg = input.trim()
    if (!msg || isLoading || isComplete) return
    setInput('')
    if (inputRef.current) inputRef.current.style.height = 'auto'
    onSend(msg)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const greeting = `Hi! I'm here to help with "${form.name}". Let's get started — what's your full name?`

  return (
    <div className="flex h-[calc(100dvh-57px)] flex-col" style={{ background: 'var(--bg-base)' }}>

      {/* ── Welcome ─────────────────────────────────────────────────────────── */}
      {isWelcome && (
        <div className="relative flex flex-1 flex-col overflow-hidden">

          {/* Ambient orbs */}
          <div
            className="pointer-events-none absolute"
            style={{
              top: '-40px', right: '-60px',
              width: '460px', height: '340px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(45,255,180,0.07), transparent 65%)',
              filter: 'blur(2px)',
            }}
          />
          <div
            className="pointer-events-none absolute"
            style={{
              bottom: '120px', left: '-80px',
              width: '340px', height: '260px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(245,197,53,0.05), transparent 65%)',
              filter: 'blur(2px)',
            }}
          />

          {/* ── TOP — identity + greeting ───────────────────────────────────── */}
          <div className="relative z-10 px-6 pt-10 sm:pt-14">
            <div className="mx-auto max-w-lg">

              {showBackToDashboard && (
                <Link
                  to="/dashboard"
                  className="rise-in mb-4 inline-flex items-center gap-1.5 no-underline transition hover:opacity-70"
                  style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--sea-ink-soft)', animationDelay: '0ms' }}
                >
                  <ArrowLeft size={11} />
                  Dashboard
                </Link>
              )}

              <p className="island-kicker rise-in mb-5 flex items-center gap-1.5" style={{ animationDelay: showBackToDashboard ? '40ms' : '0ms' }}>
                <MessageSquare size={11} />
                Intake
              </p>

              <h1
                className="rise-in whitespace-nowrap leading-tight tracking-tight"
                style={{
                  fontFamily: 'Syne, sans-serif',
                  fontWeight: 800,
                  fontSize: 'clamp(1.8rem, 5vw, 2.6rem)',
                  color: 'var(--sea-ink)',
                  animationDelay: '70ms',
                }}
              >
                {form.name}
              </h1>

              {form.description && (
                <p
                  className="rise-in mt-7 text-base leading-relaxed"
                  style={{
                    fontFamily: 'Fraunces, Georgia, serif',
                    fontStyle: 'italic',
                    fontWeight: 400,
                    color: 'var(--sea-ink-soft)',
                    animationDelay: '150ms',
                    maxWidth: '36rem',
                  }}
                >
                  {form.description}
                </p>
              )}

              {/* Greeting card — breathes below the description */}
              <div
                className="rise-in mt-10 rounded-xl p-5"
                style={{
                  borderTop: '1px solid rgba(45,255,180,0.18)',
                  borderRight: '1px solid rgba(45,255,180,0.18)',
                  borderBottom: '1px solid rgba(45,255,180,0.18)',
                  borderLeft: '2px solid var(--lagoon)',
                  background: 'rgba(45,255,180,0.035)',
                  backdropFilter: 'blur(8px)',
                  boxShadow: '0 1px 0 rgba(45,255,180,0.08) inset, 0 12px 40px rgba(0,0,0,0.06)',
                  animationDelay: '230ms',
                }}
              >
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles size={12} style={{ color: 'var(--lagoon)', opacity: 0.8 }} />
                  <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--lagoon)', opacity: 0.7 }}>
                    AI Assistant
                  </span>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--sea-ink)' }}>
                  {greeting}
                </p>
              </div>

            </div>
          </div>

          {/* ── SPACER ──────────────────────────────────────────────────────── */}
          <div className="flex-1" />

          {/* ── BOTTOM — input only ─────────────────────────────────────────── */}
          <div className="relative z-10 px-6 pb-6 sm:pb-8">
            <div className="mx-auto max-w-lg">

              <div
                className="rise-in"
                style={{
                  animationDelay: '300ms',
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: '8px',
                  padding: '8px 8px 8px 18px',
                  borderRadius: '20px',
                  border: `1px solid ${inputFocused ? 'rgba(45,255,180,0.45)' : 'var(--line)'}`,
                  background: 'var(--surface)',
                  backdropFilter: 'blur(8px)',
                  boxShadow: inputFocused ? '0 0 0 3px rgba(45,255,180,0.07)' : 'none',
                  transition: 'border-color 150ms ease, box-shadow 150ms ease',
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder="Type your answer…"
                  className="flex-1 resize-none bg-transparent py-1.5 text-sm outline-none"
                  style={{ color: 'var(--sea-ink)', maxHeight: '140px', overflowY: 'auto', lineHeight: '1.5' }}
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="mb-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-25"
                  style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
                >
                  <Send size={13} />
                </button>
              </div>

              <p className="rise-in mt-4 text-center" style={{ fontSize: '10px', color: 'var(--sea-ink-soft)', opacity: 0.4, animationDelay: '370ms' }}>
                Powered by Formlink · Data saved to Notion
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── Chat ────────────────────────────────────────────────────────────── */}
      {!isWelcome && (
        <>
          {/* Slim context bar */}
          <div
            className="flex-shrink-0 px-6 py-3"
            style={{
              borderBottom: '1px solid var(--line)',
              background: 'var(--header-bg)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div className="flex items-center justify-between">
              <p className="island-kicker flex items-center gap-1.5">
                <MessageSquare size={11} />
                {form.name}
              </p>
              {showBackToDashboard && (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 no-underline transition hover:opacity-70"
                  style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--sea-ink-soft)' }}
                >
                  <ArrowLeft size={11} />
                  Dashboard
                </Link>
              )}
            </div>
          </div>

          {/* Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-6">
            <div className="mx-auto flex max-w-lg flex-col gap-4">

              <AiBubble text={greeting} />

              {history.map((msg, i) =>
                msg.role === 'assistant'
                  ? <AiBubble key={i} text={msg.content} />
                  : <UserBubble key={i} text={msg.content} />
              )}

              {isLoading && <TypingIndicator />}
              {isComplete && <CompletedCard />}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Input bar */}
          <div
            className="flex-shrink-0 px-4 py-4 sm:px-6"
            style={{ borderTop: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(12px)' }}
          >
            <div
              className="mx-auto max-w-lg"
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: '8px',
                padding: '8px 8px 8px 18px',
                borderRadius: '20px',
                border: `1px solid ${inputFocused ? 'rgba(45,255,180,0.45)' : 'var(--line)'}`,
                background: 'var(--surface)',
                backdropFilter: 'blur(8px)',
                boxShadow: inputFocused ? '0 0 0 3px rgba(45,255,180,0.07)' : 'none',
                transition: 'border-color 150ms ease, box-shadow 150ms ease',
              }}
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                disabled={isLoading || isComplete}
                placeholder={isComplete ? 'Submission complete' : 'Type your answer…'}
                className="flex-1 resize-none bg-transparent py-1.5 text-sm outline-none disabled:opacity-40"
                style={{ color: 'var(--sea-ink)', maxHeight: '140px', overflowY: 'auto', lineHeight: '1.5' }}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading || isComplete}
                aria-label="Send message"
                className="mb-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-25"
                style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
              >
                <Send size={13} />
              </button>
            </div>
            <p className="mt-3 text-center" style={{ fontSize: '10px', color: 'var(--sea-ink-soft)', opacity: 0.4 }}>
              Powered by Formlink · Data saved to Notion
            </p>
          </div>
        </>
      )}
    </div>
  )
}

// ─── Bubbles ──────────────────────────────────────────────────────────────────

function AiBubble({ text }: { text: string }) {
  return (
    <div
      className="rounded-sm rounded-r-xl px-4 py-3 text-sm leading-relaxed"
      style={{
        borderTop: '1px solid rgba(45,255,180,0.13)',
        borderRight: '1px solid rgba(45,255,180,0.13)',
        borderBottom: '1px solid rgba(45,255,180,0.13)',
        borderLeft: '2px solid var(--lagoon)',
        background: 'rgba(45,255,180,0.03)',
        color: 'var(--sea-ink)',
      }}
    >
      {text}
    </div>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div
        className="max-w-[78%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm leading-relaxed"
        style={{
          background: 'var(--surface-strong)',
          border: '1px solid var(--line)',
          color: 'var(--sea-ink)',
        }}
      >
        {text}
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div
      className="flex items-center gap-1.5 rounded-sm rounded-r-xl px-4 py-3"
      style={{
        borderTop: '1px solid rgba(45,255,180,0.13)',
        borderRight: '1px solid rgba(45,255,180,0.13)',
        borderBottom: '1px solid rgba(45,255,180,0.13)',
        borderLeft: '2px solid var(--lagoon)',
        background: 'rgba(45,255,180,0.03)',
        width: 'fit-content',
      }}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block rounded-full"
          style={{
            width: '5px', height: '5px',
            background: 'var(--lagoon)',
            animation: `pulse-dot 1.4s ${i * 0.18}s infinite`,
          }}
        />
      ))}
    </div>
  )
}

function CompletedCard() {
  return (
    <div
      className="rounded-xl px-5 py-4"
      style={{
        border: '1px solid rgba(245,197,53,0.28)',
        background: 'rgba(245,197,53,0.05)',
        boxShadow: '0 1px 0 rgba(245,197,53,0.08) inset',
      }}
    >
      <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--palm)' }}>
        <CheckCircle2 size={15} />
        Submitted to Notion
      </p>
      <p className="mt-1 text-sm" style={{ color: 'var(--sea-ink-soft)' }}>
        Your response has been saved. Thank you!
      </p>
    </div>
  )
}
