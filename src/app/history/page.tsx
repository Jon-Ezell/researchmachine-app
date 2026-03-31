'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { ResearchSession } from '@/lib/types'

export default function HistoryPage() {
  const router = useRouter()
  const [sessions, setSessions] = useState<ResearchSession[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')

  useEffect(() => {
    fetch('/api/sessions')
      .then(r => r.json())
      .then(d => setSessions(d.sessions ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  async function deleteSession(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    if (!confirm('Delete this research session?')) return
    await fetch(`/api/sessions?id=${id}`, { method: 'DELETE' })
    setSessions(prev => prev.filter(s => s.id !== id))
  }

  const filtered = sessions.filter(s =>
    !filter.trim() ||
    s.topic.toLowerCase().includes(filter.toLowerCase()) ||
    s.tags.some(t => t.toLowerCase().includes(filter.toLowerCase()))
  )

  const statusColor: Record<string, string> = {
    complete:     'var(--green)',
    error:        'var(--red)',
    curating:     'var(--accent)',
    processing:   'var(--accent)',
    synthesizing: 'var(--accent)',
  }

  return (
    <div className="page-wrapper pt-10 pb-20">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <p className="eyebrow mb-3">Vault</p>
          <h1
            className="text-3xl sm:text-4xl"
            style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontWeight: 700 }}
          >
            Research History
          </h1>
        </div>
        <button
          onClick={() => router.push('/')}
          className="self-start sm:self-auto px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all min-h-[44px]"
          style={{
            background: 'var(--accent)',
            color: '#faf9f6',
            fontFamily: 'var(--font-ui)',
            letterSpacing: '0.01em',
          }}
        >
          + New Research
        </button>
      </div>

      {/* Search filter */}
      <div className="relative mb-5">
        <label htmlFor="vault-filter" className="sr-only">Filter sessions</label>
        <input
          id="vault-filter"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter by topic or tag…"
          className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all"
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
      </div>

      <hr className="rule mb-0" />

      {/* Sessions list */}
      {loading ? (
        <p
          className="text-sm text-center py-16"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
        >
          loading…
        </p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-base mb-3" style={{ color: 'var(--muted)', fontFamily: 'var(--font-body)' }}>
            {filter ? 'No sessions match that filter.' : 'Your vault is empty.'}
          </p>
          {!filter && (
            <button
              onClick={() => router.push('/')}
              className="text-sm cursor-pointer transition-opacity hover:opacity-70"
              style={{ color: 'var(--accent)', fontFamily: 'var(--font-ui)' }}
            >
              Start your first research session →
            </button>
          )}
        </div>
      ) : (
        <div>
          {filtered.map(session => {
            const dateStr = new Date(session.createdAt).toLocaleDateString('en-US', {
              month: 'long', day: 'numeric', year: 'numeric',
            })
            const sourceCount = session.sources.filter(s => s.approved).length

            return (
              <div
                key={session.id}
                onClick={() => router.push(`/session/${session.id}`)}
                className="py-5 border-b cursor-pointer transition-colors group"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <p
                        className="text-base font-medium leading-snug group-hover:underline decoration-1 underline-offset-2"
                        style={{
                          color: 'var(--ink)',
                          fontFamily: 'var(--font-display)',
                          textDecorationColor: 'var(--accent)',
                        }}
                      >
                        {session.topic}
                      </p>
                      {session.vaultPath && (
                        <span
                          className="text-xs shrink-0"
                          style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}
                        >
                          ✓
                        </span>
                      )}
                    </div>
                    <p className="text-xs mb-2" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                      {dateStr} · {sourceCount} source{sourceCount !== 1 ? 's' : ''}
                    </p>
                    {session.summary && (
                      <p
                        className="text-sm leading-relaxed line-clamp-2"
                        style={{ color: 'var(--muted)', fontFamily: 'var(--font-body)' }}
                      >
                        {session.summary}
                      </p>
                    )}
                    {session.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {session.tags.slice(0, 5).map(tag => (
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
                  </div>

                  <div className="flex items-start gap-2 shrink-0 mt-0.5">
                    <span
                      className="text-xs"
                      style={{
                        color: statusColor[session.status] ?? 'var(--muted)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {session.status === 'complete' ? '✓' : session.status}
                    </span>
                    <button
                      onClick={(e) => deleteSession(session.id, e)}
                      className="text-xs cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity hover:opacity-100 min-h-[24px] min-w-[24px] flex items-center justify-center"
                      style={{ color: 'var(--muted2)', fontFamily: 'var(--font-mono)' }}
                      title="Delete session"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
