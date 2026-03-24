import { useEffect, useRef, useState } from 'react'
import { Send, CheckCircle2, MessageSquare, Sparkles } from 'lucide-react'
import type { ChatMessage, Form } from '#/types'

type Props = {
  form: Form
  history: ChatMessage[]
  isLoading: boolean
  isComplete: boolean
  onSend: (message: string) => void
}

export default function ChatWindow({ form, history, isLoading, isComplete, onSend }: Props) {
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const isWelcome = history.length === 0 && !isLoading

  // Only auto-scroll once conversation begins
  useEffect(() => {
    if (isWelcome) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, isLoading, isWelcome])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  function handleSend() {
    const msg = input.trim()
    if (!msg || isLoading || isComplete) return
    setInput('')
    onSend(msg)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const greeting = `Hi! I'm here to help with "${form.name}". Let's get started — what's your full name?`

  return (
    <div className="flex h-[calc(100dvh-57px)] flex-col" style={{ background: 'var(--bg-base)' }}>

      {/* ── Welcome state ──────────────────────────────────────────────────── */}
      {isWelcome && (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
          <div className="w-full max-w-lg">

            {/* Kicker */}
            <p className="island-kicker mb-6 flex items-center gap-1.5">
              <MessageSquare size={11} />
              {form.name}
            </p>

            {/* Form title */}
            <h1
              className="mb-3 leading-[0.9] tracking-tight"
              style={{
                fontFamily: 'Syne, sans-serif',
                fontWeight: 800,
                fontSize: 'clamp(2.4rem, 7vw, 4rem)',
                color: 'var(--sea-ink)',
              }}
            >
              {form.name}
            </h1>

            {form.description && (
              <p className="mb-10 text-sm leading-relaxed" style={{ color: 'var(--sea-ink-soft)' }}>
                {form.description}
              </p>
            )}

            {/* AI greeting card */}
            <div
              className="mb-10 rounded-xl p-5"
              style={{
                borderLeft: '2px solid var(--lagoon)',
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderLeftWidth: '2px',
                borderLeftColor: 'var(--lagoon)',
              }}
            >
              <div className="mb-3 flex items-center gap-2" style={{ color: 'var(--lagoon)', opacity: 0.7 }}>
                <Sparkles size={13} />
                <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  AI Assistant
                </span>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--sea-ink)' }}>
                {greeting}
              </p>
            </div>

            {/* Input */}
            <InputBar
              inputRef={inputRef}
              input={input}
              isLoading={false}
              isComplete={false}
              onChange={setInput}
              onKeyDown={handleKeyDown}
              onSend={handleSend}
            />

            <p className="mt-4 text-center" style={{ fontSize: '10px', color: 'var(--sea-ink-soft)', opacity: 0.4 }}>
              Powered by Formlink · Data saved to Notion
            </p>
          </div>
        </div>
      )}

      {/* ── Active chat state ───────────────────────────────────────────────── */}
      {!isWelcome && (
        <>
          {/* Slim context bar */}
          <div
            className="flex-shrink-0 px-6 py-3"
            style={{ borderBottom: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(12px)' }}
          >
            <p className="island-kicker flex items-center gap-1.5">
              <MessageSquare size={11} />
              {form.name}
            </p>
          </div>

          {/* Message list */}
          <div className="flex-1 overflow-y-auto px-6 py-8">
            <div className="mx-auto flex max-w-lg flex-col gap-6">

              {/* Greeting as first message */}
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

          {/* Input area */}
          <div
            className="flex-shrink-0 px-6 py-5"
            style={{ borderTop: '1px solid var(--line)', background: 'var(--header-bg)', backdropFilter: 'blur(12px)' }}
          >
            <div className="mx-auto max-w-lg">
              <InputBar
                inputRef={inputRef}
                input={input}
                isLoading={isLoading}
                isComplete={isComplete}
                onChange={setInput}
                onKeyDown={handleKeyDown}
                onSend={handleSend}
              />
              <p className="mt-3 text-center" style={{ fontSize: '10px', color: 'var(--sea-ink-soft)', opacity: 0.45 }}>
                Powered by Formlink · Data saved to Notion
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

type InputBarProps = {
  inputRef: React.RefObject<HTMLInputElement | null>
  input: string
  isLoading: boolean
  isComplete: boolean
  onChange: (val: string) => void
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void
  onSend: () => void
}

function InputBar({ inputRef, input, isLoading, isComplete, onChange, onKeyDown, onSend }: InputBarProps) {
  return (
    <div className="flex items-center gap-4">
      <input
        ref={inputRef}
        type="text"
        value={input}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        disabled={isLoading || isComplete}
        placeholder={isComplete ? 'Submission complete' : 'Type your answer…'}
        className="flex-1 bg-transparent py-2 text-sm outline-none disabled:opacity-40"
        style={{
          color: 'var(--sea-ink)',
          borderBottom: '1px solid var(--line)',
          transition: 'border-color 150ms ease',
        }}
        onFocus={(e) => (e.currentTarget.style.borderBottomColor = 'rgba(45,255,180,0.5)')}
        onBlur={(e) => (e.currentTarget.style.borderBottomColor = 'var(--line)')}
      />
      <button
        onClick={onSend}
        disabled={!input.trim() || isLoading || isComplete}
        aria-label="Send message"
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-25"
        style={{ background: 'var(--palm)', color: 'var(--palm-text)' }}
      >
        <Send size={13} />
      </button>
    </div>
  )
}

function AiBubble({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-4">
      <div
        className="mt-1 flex-shrink-0 self-stretch rounded-full"
        style={{ width: '2px', background: 'var(--lagoon)', opacity: 0.7, minHeight: '18px', animation: 'glow-pulse 3s infinite' }}
      />
      <p className="text-sm leading-relaxed" style={{ color: 'var(--sea-ink)', paddingTop: '1px' }}>
        {text}
      </p>
    </div>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <div
        className="max-w-[72%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm leading-relaxed"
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
    <div className="flex items-start gap-4">
      <div
        className="mt-1 flex-shrink-0 self-stretch rounded-full"
        style={{ width: '2px', background: 'var(--lagoon)', minHeight: '18px', animation: 'glow-pulse 1.5s infinite' }}
      />
      <div className="flex items-center gap-1.5 py-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="block rounded-full"
            style={{
              width: '5px',
              height: '5px',
              background: 'var(--lagoon)',
              animation: `pulse-dot 1.4s ${i * 0.18}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  )
}

function CompletedCard() {
  return (
    <div
      className="rounded-xl px-5 py-4"
      style={{
        border: '1px solid rgba(245,197,53,0.25)',
        background: 'rgba(245,197,53,0.06)',
      }}
    >
      <p className="flex items-center gap-2 font-semibold" style={{ color: 'var(--palm)' }}>
        <CheckCircle2 size={15} />
        Submitted to Notion
      </p>
      <p className="mt-1 text-sm" style={{ color: 'var(--sea-ink-soft)' }}>
        Your response has been saved. Thank you!
      </p>
    </div>
  )
}
