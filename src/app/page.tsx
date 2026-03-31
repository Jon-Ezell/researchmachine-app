'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { ResearchSession } from '@/lib/types'

function SessionCard({ session }: { session: ResearchSession }) {
  const router = useRouter()
  const dateStr = new Date(session.createdAt).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  })
  const sourceCount = session.sources.filter(s => s.approved).length

  const statusColor: Record<string, string> = {
    complete:     'var(--green)',
    error:        'var(--red)',
    curating:     'var(--accent)',
    processing:   'var(--accent)',
    synthesizing: 'var(--accent)',
    discovering:  'var(--muted)',
  }

  return (
    <button
      onClick={() => router.push(`/session/${session.id}`)}
      className="w-full text-left py-5 border-b transition-colors cursor-pointer group"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p
            className="text-base font-medium leading-snug mb-1 group-hover:underline decoration-1 underline-offset-2"
            style={{
              color: 'var(--ink)',
              fontFamily: 'var(--font-display)',
              textDecorationColor: 'var(--accent)',
            }}
          >
            {session.topic}
          </p>
          <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
            {dateStr} · {sourceCount} source{sourceCount !== 1 ? 's' : ''}
          </p>
          {session.summary && (
            <p
              className="text-sm mt-1.5 leading-relaxed line-clamp-2"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-body)' }}
            >
              {session.summary}
            </p>
          )}
        </div>
        <span
          className="shrink-0 text-xs mt-0.5"
          style={{
            color: statusColor[session.status] ?? 'var(--muted)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          {session.status === 'complete' ? '✓' : session.status}
        </span>
      </div>
      {session.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2.5">
          {session.tags.slice(0, 4).map(tag => (
            <span
              key={tag}
              className="text-xs px-2 py-0.5 rounded-full border"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--muted)',
                fontFamily: 'var(--font-ui)',
                background: 'var(--surface2)',
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </button>
  )
}

export default function Home() {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [topic, setTopic] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ResearchSession[]>([])

  useEffect(() => {
    fetch('/api/sessions')
      .then(r => r.json())
      .then(d => setSessions(d.sessions ?? []))
      .catch(() => {})
    inputRef.current?.focus()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!topic.trim() || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), maxResults: 10 }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Search failed')
      router.push(`/session/${data.sessionId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setLoading(false)
    }
  }

  return (
    <div className="page-wrapper text-center">

      {/* Hero */}
      <div className="pt-16 sm:pt-24 pb-5">
        <p className="eyebrow mb-5">Research Machine</p>
        <h1
          className="text-4xl sm:text-5xl leading-tight mb-5"
          style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontWeight: 700 }}
        >
          What do you want to<br />
          <em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>understand today?</em>
        </h1>
        <p
          className="text-base leading-relaxed mx-auto max-w-md"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-body)' }}
        >
          Enter a topic. Get a synthesized research artifact — themes, takeaways, and sources — in minutes.
        </p>
      </div>

      {/* Search form */}
      <form onSubmit={handleSubmit} className="relative mb-5">
        <label
          htmlFor="topic-input"
          className="sr-only"
        >
          Research topic
        </label>
        <input
          id="topic-input"
          ref={inputRef}
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="AI product design patterns, onboarding UX, LLM evaluation…"
          disabled={loading}
          className="w-full px-5 py-4 rounded-xl text-sm outline-none transition-all disabled:opacity-50"
          style={{
            background: 'var(--surface)',
            border: '1.5px solid var(--border)',
            color: 'var(--ink)',
            fontFamily: 'var(--font-ui)',
            boxShadow: '0 1px 3px rgba(26,25,22,0.04)',
          }}
          onFocus={e => {
            e.currentTarget.style.borderColor = 'var(--accent-dim)'
            e.currentTarget.style.boxShadow = '0 0 0 3px var(--accent-glow), 0 1px 3px rgba(26,25,22,0.04)'
          }}
          onBlur={e => {
            e.currentTarget.style.borderColor = 'var(--border)'
            e.currentTarget.style.boxShadow = '0 1px 3px rgba(26,25,22,0.04)'
          }}
        />
        <button
          type="submit"
          disabled={!topic.trim() || loading}
          className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg text-xs font-semibold transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          style={{
            background: loading ? 'var(--accent-glow)' : 'var(--accent)',
            color: loading ? 'var(--accent)' : '#faf9f6',
            fontFamily: 'var(--font-ui)',
            letterSpacing: '0.03em',
            minHeight: 36,
            minWidth: 44,
          }}
        >
          {loading ? 'searching…' : 'Research →'}
        </button>
      </form>

      {error && (
        <p className="text-xs text-center mb-4 mt-2" style={{ color: 'var(--red)', fontFamily: 'var(--font-ui)' }}>
          {error}
        </p>
      )}

      {/* Divider */}
      <hr className="rule mt-5 mb-0" />

      {/* Recent sessions */}
      {sessions.length > 0 && (
        <div className="mt-5 pb-16 text-left">
          <p className="eyebrow mb-5">Recent Research</p>
          <div className="flex flex-col">
            {sessions.slice(0, 6).map(s => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
          {sessions.length > 6 && (
            <button
              onClick={() => router.push('/history')}
              className="mt-6 text-sm cursor-pointer transition-colors"
              style={{
                color: 'var(--accent)',
                fontFamily: 'var(--font-ui)',
                letterSpacing: '0.01em',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent-dim)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--accent)' }}
            >
              View all {sessions.length} sessions →
            </button>
          )}
        </div>
      )}

      {sessions.length === 0 && (
        <div className="pb-16" />
      )}
    </div>
  )
}
