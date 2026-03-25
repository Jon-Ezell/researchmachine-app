'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import type { ResearchSession, Source } from '@/lib/types'

// ── Subcomponents ─────────────────────────────────────────────────────────────

function formatDuration(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}

function VideoCard({
  source,
  onToggle,
  disabled,
}: {
  source: Source
  onToggle: (id: string) => void
  disabled: boolean
}) {
  const statusDot: Record<string, string> = {
    pending:     'var(--muted)',
    downloading: 'var(--amber)',
    downloaded:  'var(--amber)',
    cleaning:    'var(--amber)',
    cleaned:     'var(--green)',
    uploading:   'var(--amber)',
    uploaded:    'var(--green)',
    error:       'var(--red)',
  }

  return (
    <div
      className="relative rounded-lg border overflow-hidden transition-all"
      style={{
        background: source.approved ? 'var(--surface)' : 'var(--bg)',
        borderColor: source.approved ? 'var(--border2)' : 'var(--border)',
        opacity: source.approved ? 1 : 0.45,
      }}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-black overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={source.thumbnailUrl}
          alt={source.title}
          className="w-full h-full object-cover"
        />
        {source.transcriptStatus !== 'pending' && (
          <div
            className="absolute top-2 right-2 w-2 h-2 rounded-full"
            style={{ background: statusDot[source.transcriptStatus] ?? 'var(--muted)' }}
          />
        )}
        {source.duration > 0 && (
          <span
            className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-xs"
            style={{ background: 'rgba(0,0,0,0.7)', color: 'var(--white)', fontFamily: 'var(--font-mono)' }}
          >
            {formatDuration(source.duration)}
          </span>
        )}
      </div>
      {/* Info */}
      <div className="p-3">
        <p className="text-xs font-medium leading-snug mb-1" style={{ color: 'var(--text)' }}>
          {source.title}
        </p>
        <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          {source.channel}
        </p>
        {source.error && (
          <p className="text-xs mt-1" style={{ color: 'var(--red)' }}>{source.error}</p>
        )}
      </div>
      {/* Toggle button */}
      <button
        onClick={() => !disabled && onToggle(source.id)}
        disabled={disabled}
        className="absolute top-2 left-2 w-6 h-6 rounded-full border flex items-center justify-center text-xs transition-all cursor-pointer disabled:cursor-not-allowed"
        style={{
          background: source.approved ? 'var(--amber)' : 'rgba(0,0,0,0.6)',
          borderColor: source.approved ? 'var(--amber)' : 'var(--border2)',
          color: source.approved ? 'var(--bg)' : 'var(--muted)',
        }}
        title={source.approved ? 'Remove from session' : 'Add to session'}
      >
        {source.approved ? '✓' : '+'}
      </button>
    </div>
  )
}

function ProcessingStep({
  label,
  status,
  detail,
}: {
  label: string
  status: 'waiting' | 'active' | 'done' | 'error'
  detail?: string
}) {
  const iconMap = { waiting: '○', active: '◐', done: '●', error: '✕' }
  const colorMap = {
    waiting: 'var(--muted)',
    active:  'var(--amber)',
    done:    'var(--green)',
    error:   'var(--red)',
  }

  return (
    <div className="flex items-start gap-3 py-2">
      <span
        className="text-sm mt-0.5 shrink-0"
        style={{ color: colorMap[status], fontFamily: 'var(--font-mono)' }}
      >
        {iconMap[status]}
      </span>
      <div>
        <p className="text-sm" style={{ color: status === 'waiting' ? 'var(--muted)' : 'var(--text)' }}>
          {label}
        </p>
        {detail && (
          <p className="text-xs mt-0.5" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
            {detail}
          </p>
        )}
      </div>
    </div>
  )
}

function ResearchProduct({ session }: { session: ResearchSession }) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(!!session.vaultPath)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [expandedTheme, setExpandedTheme] = useState<number | null>(0)

  async function handleSave() {
    setSaving(true)
    setSaveError(null)
    try {
      const res = await fetch('/api/vault/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSaved(true)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Summary */}
      <section>
        <p className="eyebrow mb-3">Summary</p>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
          {session.summary}
        </p>
      </section>

      {/* Themes */}
      {session.themes.length > 0 && (
        <section>
          <p className="eyebrow mb-3">Key Themes</p>
          <div className="space-y-2">
            {session.themes.map((theme, i) => (
              <div
                key={i}
                className="rounded-lg border overflow-hidden"
                style={{ borderColor: expandedTheme === i ? 'var(--border2)' : 'var(--border)', background: 'var(--surface)' }}
              >
                <button
                  className="w-full text-left px-4 py-3 flex items-center justify-between cursor-pointer"
                  onClick={() => setExpandedTheme(expandedTheme === i ? null : i)}
                >
                  <span className="text-sm font-semibold" style={{ color: 'var(--white)' }}>
                    {theme.title}
                  </span>
                  <span style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    {expandedTheme === i ? '−' : '+'}
                  </span>
                </button>
                {expandedTheme === i && (
                  <div className="px-4 pb-4 border-t" style={{ borderColor: 'var(--border)' }}>
                    <p className="text-sm leading-relaxed mt-3" style={{ color: 'var(--text)' }}>
                      {theme.description}
                    </p>
                    {theme.citations.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {theme.citations.map((c, ci) => (
                          <blockquote
                            key={ci}
                            className="pl-3 border-l text-xs leading-relaxed italic"
                            style={{ borderColor: 'var(--amber-dim)', color: 'var(--muted)' }}
                          >
                            &ldquo;{c.excerpt}&rdquo;
                            <span className="not-italic ml-2" style={{ color: 'var(--muted2)' }}>
                              — {c.sourceId}
                            </span>
                          </blockquote>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Takeaways */}
      {session.takeaways.length > 0 && (
        <section>
          <p className="eyebrow mb-3">Actionable Takeaways</p>
          <ul className="space-y-2">
            {session.takeaways.map((t, i) => (
              <li key={i} className="flex items-start gap-3 text-sm" style={{ color: 'var(--text)' }}>
                <span style={{ color: 'var(--amber)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>→</span>
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sources */}
      <section>
        <p className="eyebrow mb-3">Sources</p>
        <div className="space-y-2">
          {session.sources.filter(s => s.approved).map(s => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 text-xs p-3 rounded-lg border no-underline transition-all"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border2)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)' }}
            >
              <span style={{ color: 'var(--amber)' }}>↗</span>
              <span className="flex-1 truncate">{s.title}</span>
              <span style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>{s.channel}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Tags */}
      {session.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {session.tags.map(tag => (
            <span
              key={tag}
              className="text-xs px-2 py-1 rounded-full border"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Save to vault */}
      <div
        className="p-4 rounded-lg border flex items-center justify-between"
        style={{ background: 'var(--surface)', borderColor: saved ? 'var(--green)' : 'var(--border)' }}
      >
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--white)' }}>
            {saved ? 'Saved to Obsidian vault' : 'Save to Obsidian vault'}
          </p>
          {session.vaultPath && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
              {session.vaultPath.split('/').slice(-2).join('/')}
            </p>
          )}
          {saveError && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--red)' }}>{saveError}</p>
          )}
        </div>
        {!saved && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            style={{ background: 'var(--amber)', color: 'var(--bg)', fontFamily: 'var(--font-mono)' }}
          >
            {saving ? 'saving…' : 'Save →'}
          </button>
        )}
        {saved && (
          <span className="text-xs" style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>✓ saved</span>
        )}
      </div>

      {/* NotebookLM link */}
      {session.notebookUrl && (
        <a
          href={session.notebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-xs no-underline transition-opacity hover:opacity-70"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
        >
          ↗ Open in NotebookLM
        </a>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

type PipelineStep = 'curating' | 'processing' | 'synthesizing' | 'complete'

function stepIndex(status: string): number {
  return ['curating', 'processing', 'synthesizing', 'complete'].indexOf(status)
}

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [session, setSession] = useState<ResearchSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [pipelineRunning, setPipelineRunning] = useState(false)
  const [customUrl, setCustomUrl] = useState('')
  const [addingUrl, setAddingUrl] = useState(false)
  const [urlError, setUrlError] = useState<string | null>(null)

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/sessions?id=${id}`)
      if (!res.ok) return
      const data = await res.json()
      setSession(data)
    } catch { /* ignore */ }
  }, [id])

  useEffect(() => {
    fetchSession().finally(() => setLoading(false))
  }, [fetchSession])

  // Poll while pipeline is running
  useEffect(() => {
    if (!pipelineRunning) return
    const interval = setInterval(fetchSession, 2000)
    return () => clearInterval(interval)
  }, [pipelineRunning, fetchSession])

  function toggleSource(sourceId: string) {
    if (!session) return
    const updated = {
      ...session,
      sources: session.sources.map(s =>
        s.id === sourceId ? { ...s, approved: !s.approved } : s
      ),
    }
    setSession(updated)
    fetch('/api/sessions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: session.id, sources: updated.sources }),
    })
  }

  async function addCustomUrl() {
    if (!customUrl.trim() || !session) return
    setAddingUrl(true)
    setUrlError(null)
    try {
      // Validate it looks like a YouTube URL
      const ytPattern = /(?:youtu\.be\/|youtube\.com\/watch\?v=)([\w-]+)/
      const match = customUrl.match(ytPattern)
      if (!match) throw new Error('Must be a YouTube URL')

      const videoId = match[1]
      const newSource = {
        id: crypto.randomUUID(),
        videoId,
        title: customUrl,
        channel: 'Custom',
        url: `https://www.youtube.com/watch?v=${videoId}`,
        duration: 0,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        approved: true,
        transcriptPath: null,
        transcriptStatus: 'pending' as const,
      }
      const updated = { ...session, sources: [...session.sources, newSource] }
      setSession(updated)
      await fetch('/api/sessions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: session.id, sources: updated.sources }),
      })
      setCustomUrl('')
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Invalid URL')
    } finally {
      setAddingUrl(false)
    }
  }

  async function runPipeline() {
    if (!session || pipelineRunning) return
    const approved = session.sources.filter(s => s.approved).map(s => s.id)
    if (approved.length === 0) return
    setPipelineRunning(true)

    try {
      // Step 1: transcripts
      await fetch('/api/transcripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, sourceIds: approved }),
      })
      await fetchSession()

      // Step 2: synthesize
      await fetch('/api/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id }),
      })
      await fetchSession()
    } finally {
      setPipelineRunning(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-sm" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          loading…
        </p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-sm" style={{ color: 'var(--muted)' }}>Session not found.</p>
        <button onClick={() => router.push('/')} className="text-xs" style={{ color: 'var(--amber)' }}>
          ← Back home
        </button>
      </div>
    )
  }

  const currentStep = stepIndex(session.status)
  const isBusy = pipelineRunning || (session.status !== 'curating' && session.status !== 'complete' && session.status !== 'error')
  const approvedCount = session.sources.filter(s => s.approved).length

  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="mb-10">
        <button
          onClick={() => router.push('/')}
          className="text-xs mb-4 cursor-pointer transition-opacity hover:opacity-70"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
        >
          ← back
        </button>
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold" style={{ color: 'var(--white)', fontFamily: 'var(--font-serif)' }}>
            {session.topic}
          </h1>
          <span
            className="shrink-0 text-xs px-2 py-1 rounded-full border mt-1"
            style={{
              color: session.status === 'complete' ? 'var(--green)' : session.status === 'error' ? 'var(--red)' : 'var(--amber)',
              borderColor: session.status === 'complete' ? 'var(--green)' : session.status === 'error' ? 'var(--red)' : 'var(--amber)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {session.status}
          </span>
        </div>
      </div>

      {/* Pipeline progress (show while running or after) */}
      {(isBusy || currentStep > 0) && session.status !== 'complete' && (
        <div
          className="mb-8 p-5 rounded-xl border"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="eyebrow mb-4">Pipeline Progress</p>
          <ProcessingStep
            label="Downloading transcripts"
            status={
              currentStep > 1 ? 'done' :
              currentStep === 1 ? 'active' : 'waiting'
            }
            detail={
              currentStep === 1
                ? `${session.sources.filter(s => s.transcriptStatus === 'cleaned' || s.transcriptStatus === 'uploaded').length}/${approvedCount} complete`
                : undefined
            }
          />
          <ProcessingStep
            label="Cleaning transcripts"
            status={
              currentStep > 1 ? 'done' :
              currentStep === 1 ? 'active' : 'waiting'
            }
          />
          <ProcessingStep
            label="Uploading to NotebookLM"
            status={
              currentStep > 2 ? 'done' :
              currentStep === 2 ? 'active' : 'waiting'
            }
            detail={session.notebookUrl ? 'notebook created' : undefined}
          />
          <ProcessingStep
            label="Synthesizing across sources"
            status={
              currentStep > 2 ? 'active' : 'waiting'
            }
          />
        </div>
      )}

      {/* Source curation */}
      {session.status === 'curating' && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <p className="eyebrow">
              Sources
              <span className="ml-2 normal-case" style={{ color: 'var(--muted)' }}>
                ({approvedCount} selected)
              </span>
            </p>
          </div>

          {/* Video grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 mb-6">
            {session.sources.map(source => (
              <VideoCard
                key={source.id}
                source={source}
                onToggle={toggleSource}
                disabled={isBusy}
              />
            ))}
          </div>

          {/* Add custom URL */}
          <div className="flex gap-2 mb-6">
            <input
              value={customUrl}
              onChange={e => setCustomUrl(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addCustomUrl() }}
              placeholder="Paste a YouTube URL to add…"
              className="flex-1 px-4 py-2.5 rounded-lg text-xs outline-none transition-all"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--amber-dim)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
            />
            <button
              onClick={addCustomUrl}
              disabled={!customUrl.trim() || addingUrl}
              className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40"
              style={{ background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)' }}
            >
              Add
            </button>
          </div>
          {urlError && (
            <p className="text-xs mb-4" style={{ color: 'var(--red)' }}>{urlError}</p>
          )}

          {/* Start pipeline */}
          <button
            onClick={runPipeline}
            disabled={approvedCount === 0 || isBusy}
            className="w-full py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: 'var(--amber)',
              color: 'var(--bg)',
              fontFamily: 'var(--font-mono)',
              letterSpacing: '0.05em',
            }}
          >
            Research {approvedCount} source{approvedCount !== 1 ? 's' : ''} →
          </button>
        </div>
      )}

      {/* Research product */}
      {session.status === 'complete' && (
        <ResearchProduct session={session} />
      )}

      {/* Error state */}
      {session.status === 'error' && (
        <div
          className="p-5 rounded-xl border"
          style={{ background: 'var(--surface)', borderColor: 'var(--red)' }}
        >
          <p className="text-sm font-semibold mb-2" style={{ color: 'var(--red)' }}>Pipeline error</p>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>{session.error ?? 'An unknown error occurred.'}</p>
          <button
            onClick={() => setSession({ ...session, status: 'curating' })}
            className="mt-3 text-xs cursor-pointer"
            style={{ color: 'var(--amber)' }}
          >
            ← Return to curation
          </button>
        </div>
      )}
    </div>
  )
}
