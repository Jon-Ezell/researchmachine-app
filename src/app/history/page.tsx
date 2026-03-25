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
    !filter.trim() || s.topic.toLowerCase().includes(filter.toLowerCase()) ||
    s.tags.some(t => t.toLowerCase().includes(filter.toLowerCase()))
  )

  const statusColor: Record<string, string> = {
    complete: 'var(--green)', error: 'var(--red)',
    curating: 'var(--amber)', processing: 'var(--amber)', synthesizing: 'var(--amber)',
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="eyebrow mb-2">Vault</p>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--white)', fontFamily: 'var(--font-serif)' }}>
            Research History
          </h1>
        </div>
        <button
          onClick={() => router.push('/')}
          className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all"
          style={{ background: 'var(--amber)', color: 'var(--bg)', fontFamily: 'var(--font-mono)' }}
        >
          + New Research
        </button>
      </div>

      {/* Search filter */}
      <input
        value={filter}
        onChange={e => setFilter(e.target.value)}
        placeholder="Filter by topic or tag…"
        className="w-full px-4 py-3 rounded-lg text-sm outline-none mb-6 transition-all"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}
        onFocus={e => { e.currentTarget.style.borderColor = 'var(--amber-dim)' }}
        onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
      />

      {loading ? (
        <p className="text-sm text-center py-12" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          loading…
        </p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-sm mb-2" style={{ color: 'var(--muted)' }}>
            {filter ? 'No sessions match that filter.' : 'No research sessions yet.'}
          </p>
          {!filter && (
            <button
              onClick={() => router.push('/')}
              className="text-xs cursor-pointer"
              style={{ color: 'var(--amber)' }}
            >
              Start your first research session →
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(session => {
            const dateStr = new Date(session.createdAt).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
            })
            const sourceCount = session.sources.filter(s => s.approved).length

            return (
              <div
                key={session.id}
                onClick={() => router.push(`/session/${session.id}`)}
                className="p-4 rounded-lg border cursor-pointer transition-all"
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
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--white)' }}>
                        {session.topic}
                      </p>
                      {session.vaultPath && (
                        <span className="text-xs" style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>
                          ✓ vault
                        </span>
                      )}
                    </div>
                    <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                      {dateStr} · {sourceCount} source{sourceCount !== 1 ? 's' : ''}
                    </p>
                    {session.summary && (
                      <p
                        className="text-xs mt-2 leading-relaxed line-clamp-2"
                        style={{ color: 'var(--muted)' }}
                      >
                        {session.summary}
                      </p>
                    )}
                    {session.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {session.tags.slice(0, 5).map(tag => (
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
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className="text-xs px-2 py-0.5 rounded-full border"
                      style={{
                        color: statusColor[session.status] ?? 'var(--muted)',
                        borderColor: statusColor[session.status] ?? 'var(--border)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {session.status}
                    </span>
                    <button
                      onClick={(e) => deleteSession(session.id, e)}
                      className="text-xs opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity hover:opacity-100"
                      style={{ color: 'var(--muted2)' }}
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
