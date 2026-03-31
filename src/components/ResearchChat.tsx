'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface ResearchChatProps {
  sessionId: string
  topic: string
}

export default function ResearchChat({ sessionId, topic }: ResearchChatProps) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: 'assistant',
        content: `I've read through your research on **${topic}**. What would you like to explore deeper?`,
      }])
    }
  }, [open, messages.length, topic])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streaming])

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 120)
  }, [open])

  const send = useCallback(async () => {
    const text = input.trim()
    if (!text || streaming) return
    setInput('')

    const userMsg: Message = { role: 'user', content: text }
    const history = [...messages, userMsg]
    setMessages(history)
    setStreaming(true)

    // Placeholder for streaming assistant reply
    setMessages(prev => [...prev, { role: 'assistant', content: '' }])

    abortRef.current = new AbortController()
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          messages: history.map(m => ({ role: m.role, content: m.content })),
        }),
        signal: abortRef.current.signal,
      })

      if (!res.ok || !res.body) throw new Error('Request failed')

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6)
          if (data === '[DONE]') break
          try {
            const { text } = JSON.parse(data)
            setMessages(prev => {
              const updated = [...prev]
              updated[updated.length - 1] = {
                role: 'assistant',
                content: updated[updated.length - 1].content + text,
              }
              return updated
            })
          } catch { /* skip malformed chunk */ }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setMessages(prev => {
        const updated = [...prev]
        updated[updated.length - 1] = {
          role: 'assistant',
          content: 'Something went wrong. Please try again.',
        }
        return updated
      })
    } finally {
      setStreaming(false)
    }
  }, [input, messages, sessionId, streaming])

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  function clearChat() {
    abortRef.current?.abort()
    setMessages([])
    setStreaming(false)
  }

  // Simple markdown bold renderer
  function renderContent(text: string) {
    const parts = text.split(/(\*\*[^*]+\*\*)/)
    return parts.map((part, i) =>
      part.startsWith('**') && part.endsWith('**')
        ? <strong key={i}>{part.slice(2, -2)}</strong>
        : part
    )
  }

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
      }}
    >
      {/* Chat panel */}
      {open && (
        <div
          style={{
            width: 'min(420px, calc(100vw - 48px))',
            height: 'min(520px, calc(100vh - 120px))',
            background: 'var(--surface)',
            border: '1.5px solid var(--border)',
            borderRadius: 16,
            boxShadow: '0 8px 40px rgba(26,25,22,0.14), 0 2px 8px rgba(26,25,22,0.08)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--surface2)',
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: streaming ? 'var(--accent)' : 'var(--green)',
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span style={{
                fontSize: '0.8125rem',
                fontFamily: 'var(--font-ui)',
                fontWeight: 600,
                color: 'var(--ink)',
              }}>
                Explore more
              </span>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {messages.length > 1 && (
                <button
                  onClick={clearChat}
                  title="Clear chat"
                  style={{
                    fontSize: '0.6875rem',
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--muted)',
                    cursor: 'pointer',
                    padding: '4px 8px',
                    borderRadius: 6,
                    border: '1px solid var(--border)',
                    background: 'transparent',
                    lineHeight: 1,
                  }}
                >
                  clear
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                title="Collapse"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: 'var(--muted)',
                  fontSize: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1,
                }}
              >
                ↓
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <div
                  style={{
                    maxWidth: '88%',
                    padding: '10px 14px',
                    borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: msg.role === 'user' ? 'var(--accent)' : 'var(--surface2)',
                    color: msg.role === 'user' ? '#faf9f6' : 'var(--ink2)',
                    fontSize: '0.875rem',
                    fontFamily: 'var(--font-body)',
                    lineHeight: 1.6,
                    border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                  }}
                >
                  {msg.content
                    ? renderContent(msg.content)
                    : (
                      <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <span style={{ animation: 'pulse 1.4s ease-in-out infinite', opacity: 0.5 }}>●</span>
                        <span style={{ animation: 'pulse 1.4s ease-in-out 0.2s infinite', opacity: 0.5 }}>●</span>
                        <span style={{ animation: 'pulse 1.4s ease-in-out 0.4s infinite', opacity: 0.5 }}>●</span>
                      </span>
                    )
                  }
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div
            style={{
              padding: '12px',
              borderTop: '1px solid var(--border)',
              background: 'var(--surface)',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                gap: 8,
                alignItems: 'flex-end',
                border: '1.5px solid var(--border)',
                borderRadius: 12,
                padding: '8px 8px 8px 12px',
                background: 'var(--bg)',
                transition: 'border-color 0.15s',
              }}
              onFocusCapture={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-dim)' }}
              onBlurCapture={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)' }}
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question…"
                rows={1}
                disabled={streaming}
                style={{
                  flex: 1,
                  resize: 'none',
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontFamily: 'var(--font-ui)',
                  fontSize: '0.875rem',
                  color: 'var(--ink)',
                  lineHeight: 1.5,
                  maxHeight: 96,
                  overflowY: 'auto',
                  padding: 0,
                }}
                onInput={e => {
                  const el = e.currentTarget
                  el.style.height = 'auto'
                  el.style.height = `${el.scrollHeight}px`
                }}
              />
              <button
                onClick={send}
                disabled={!input.trim() || streaming}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  border: 'none',
                  background: !input.trim() || streaming ? 'var(--surface3)' : 'var(--accent)',
                  color: !input.trim() || streaming ? 'var(--muted)' : '#faf9f6',
                  cursor: !input.trim() || streaming ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.875rem',
                  flexShrink: 0,
                  transition: 'background 0.15s',
                }}
              >
                ↑
              </button>
            </div>
            <p style={{
              fontSize: '0.625rem',
              fontFamily: 'var(--font-mono)',
              color: 'var(--muted2)',
              marginTop: 6,
              textAlign: 'center',
            }}>
              Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          height: 48,
          paddingLeft: 20,
          paddingRight: 20,
          borderRadius: 24,
          border: '1.5px solid var(--border)',
          background: open ? 'var(--accent)' : 'var(--surface)',
          color: open ? '#faf9f6' : 'var(--ink)',
          cursor: 'pointer',
          fontFamily: 'var(--font-ui)',
          fontSize: '0.875rem',
          fontWeight: 500,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          boxShadow: '0 4px 16px rgba(26,25,22,0.1)',
          transition: 'background 0.15s, color 0.15s',
          letterSpacing: '0.01em',
          whiteSpace: 'nowrap',
        }}
      >
        <span style={{ fontSize: '1rem' }}>◎</span>
        {open ? 'Close' : 'Explore more'}
        {!open && messages.length > 1 && (
          <span style={{
            background: 'var(--accent)',
            color: '#faf9f6',
            fontSize: '0.625rem',
            fontFamily: 'var(--font-mono)',
            borderRadius: 10,
            padding: '2px 6px',
            lineHeight: 1,
          }}>
            {messages.filter(m => m.role === 'user').length}
          </span>
        )}
      </button>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  )
}
