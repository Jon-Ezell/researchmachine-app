'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { ResearchSession } from '@/lib/types'

function SessionCard({ session }: { session: ResearchSession }) {
  const router = useRouter()
  const dateStr = new Date(session.createdAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
  const sourceCount = session.sources.filter(s => s.approved).length

  const statusColor: Record<string, string> = {
    complete:     'var(--green)',
    error:        'var(--red)',
    curating:     'var(--amber)',
    processing:   'var(--amber)',
    synthesizing: 'var(--amber)',
    discovering:  'var(--muted)',
  }

  return (
    <button
      onClick={() => router.push(`/session/${session.id}`)}
      className="w-full text-left p-4 rounded-lg border transition-all cursor-pointer"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      onMouseEnter={e => {
        const el = e.currentTarget as HTMLElement
        el.style.borderColor = 'var(--border2)'
        el.style.background = 'var(--surface2)'
      }}
      onMouseLeave={e => {
        const el = e.currentTarget as HTMLElement
        el.style.borderColor = 'var(--border)'
        el.style.background = 'var(--surface)'
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: 'var(--white)' }}>
            {session.topic}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
            {dateStr} · {sourceCount} source{sourceCount !== 1 ? 's' : ''}
          </p>
        </div>
        <span
          className="shrink-0 text-xs px-2 py-0.5 rounded-full border"
          style={{
            color: statusColor[session.status] ?? 'var(--muted)',
            borderColor: statusColor[session.status] ?? 'var(--border)',
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.05em',
          }}
        >
          {session.status}
        </span>
      </div>
      {session.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {session.tags.slice(0, 4).map(tag => (
            <span
              key={tag}
              className="text-xs px-1.5 py-0.5 rounded"
              style={{ background: 'var(--surface3)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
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
    <div className="max-w-2xl mx-auto px-6 py-20">
      {/* Header */}
      <div className="mb-12 text-center">
        <p className="eyebrow mb-4 inline-flex items-center gap-2">
          <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: 'var(--amber)' }} />
          Research Machine
        </p>
        <h1
          className="text-4xl font-bold leading-tight mb-3"
          style={{ color: 'var(--white)', fontFamily: 'var(--font-serif)' }}
        >
          What do you want to<br />
          <em>understand today?</em>
        </h1>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Type a topic. Get a synthesized knowledge artifact in minutes.
        </p>
      </div>

      {/* Search form */}
      <form onSubmit={handleSubmit} className="relative mb-4">
        <input
          ref={inputRef}
          value={topic}
          onChange={e => setTopic(e.target.value)}
          placeholder="e.g. AI product design patterns, onboarding UX, LLM evaluation…"
          disabled={loading}
          className="w-full px-5 py-4 rounded-xl text-sm outline-none transition-all disabled:opacity-50"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            color: 'var(--white)',
          }}
          onFocus={e => { e.currentTarget.style.borderColor = 'var(--amber-dim)' }}
          onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
        />
        <button
          type="submit"
          disabled={!topic.trim() || loading}
          className="absolute right-3 top-1/2 -translate-y-1/2 px-4 py-2 rounded-lg text-xs font-semibold transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          style={{
            background: loading ? 'var(--amber-glow)' : 'var(--amber)',
            color: loading ? 'var(--amber)' : 'var(--bg)',
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.05em',
          }}
        >
          {loading ? 'searching…' : 'research →'}
        </button>
      </form>

      {error && (
        <p className="text-xs text-center mb-4" style={{ color: 'var(--red)' }}>{error}</p>
      )}

      {/* Recent sessions */}
      {sessions.length > 0 && (
        <div className="mt-16">
          <p className="eyebrow mb-4">Recent Sessions</p>
          <div className="flex flex-col gap-2">
            {sessions.slice(0, 6).map(s => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
          {sessions.length > 6 && (
            <button
              onClick={() => router.push('/history')}
              className="mt-4 w-full text-center text-xs py-2 transition-colors cursor-pointer"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = 'var(--text)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'var(--muted)' }}
            >
              View all {sessions.length} sessions →
            </button>
          )}
        </div>
      )}
    </div>
  )
}
