'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import type { ResearchSession, Source } from '@/lib/types'
import ResearchChat from '@/components/ResearchChat'

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns true if a string looks like a transcript filename rather than a quote. */
function looksLikeFilename(s: string): boolean {
  return /\.(txt|vtt|md)$/i.test(s) || (s.includes('_') && !s.includes(' '))
}

/** Normalize a citation that may be an object OR one of several flat string formats. */
function normalizeCitation(c: unknown): { sourceId: string; excerpt: string } {
  if (c && typeof c === 'object') {
    const obj = c as Record<string, string>
    return { sourceId: obj.sourceId ?? '', excerpt: obj.excerpt ?? '' }
  }
  if (typeof c === 'string') {
    // Format: "A — B" where one side is a filename and the other is the quote
    const dashMatch = c.match(/^(.+?)\s+[—–]\s+(.+)$/)
    if (dashMatch) {
      const [, a, b] = dashMatch
      return looksLikeFilename(b.trim())
        ? { sourceId: b.trim(), excerpt: a.trim().replace(/^[""]|[""]$/g, '') }
        : { sourceId: a.trim(), excerpt: b.trim().replace(/^[""]|[""]$/g, '') }
    }
    // Format: "quote... (filename.txt)"
    const parenMatch = c.match(/^(.+?)\s+\(([^)]+)\)\s*$/)
    if (parenMatch) return { sourceId: parenMatch[2].trim(), excerpt: parenMatch[1].trim() }
    // Fallback: whole string as excerpt, no source
    return { sourceId: '', excerpt: c.replace(/^[""]|[""]$/g, '') }
  }
  return { sourceId: '', excerpt: '' }
}

function formatDuration(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}

// ── VideoCard ─────────────────────────────────────────────────────────────────

function VideoCard({
  source,
  onToggle,
  disabled,
}: {
  source: Source
  onToggle: (id: string) => void
  disabled: boolean
}) {
  const statusColor: Record<string, string> = {
    pending:     'var(--muted2)',
    downloading: 'var(--accent)',
    downloaded:  'var(--accent)',
    cleaning:    'var(--accent)',
    cleaned:     'var(--green)',
    uploading:   'var(--accent)',
    uploaded:    'var(--green)',
    error:       'var(--red)',
  }

  return (
    <div
      className="relative rounded-lg border overflow-hidden transition-all"
      style={{
        background: 'var(--surface)',
        borderColor: source.approved ? 'var(--border2)' : 'var(--border)',
        opacity: source.approved ? 1 : 0.5,
        boxShadow: source.approved ? '0 1px 4px rgba(26,25,22,0.06)' : 'none',
      }}
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gray-100 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={source.thumbnailUrl}
          alt={source.title}
          className="w-full h-full object-cover"
        />
        {source.transcriptStatus !== 'pending' && (
          <div
            className="absolute top-2 right-2 w-2 h-2 rounded-full"
            style={{ background: statusColor[source.transcriptStatus] ?? 'var(--muted2)' }}
          />
        )}
        {source.duration > 0 && (
          <span
            className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-xs"
            style={{
              background: 'rgba(0,0,0,0.65)',
              color: '#f5f4f0',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.6875rem',
            }}
          >
            {formatDuration(source.duration)}
          </span>
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <p
          className="text-xs font-medium leading-snug mb-1"
          style={{ color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}
        >
          {source.title}
        </p>
        <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          {source.channel}
        </p>
        {source.error && (
          <p className="text-xs mt-1" style={{ color: 'var(--red)', fontFamily: 'var(--font-ui)' }}>
            {source.error}
          </p>
        )}
      </div>

      {/* Toggle */}
      <button
        onClick={() => !disabled && onToggle(source.id)}
        disabled={disabled}
        className="absolute top-2 left-2 w-7 h-7 rounded-full border flex items-center justify-center text-xs transition-all cursor-pointer disabled:cursor-not-allowed"
        style={{
          background: source.approved ? 'var(--accent)' : 'rgba(250,249,246,0.85)',
          borderColor: source.approved ? 'var(--accent)' : 'rgba(228,224,216,0.8)',
          color: source.approved ? '#faf9f6' : 'var(--muted)',
          backdropFilter: 'blur(4px)',
          fontSize: '0.75rem',
        }}
        title={source.approved ? 'Remove from session' : 'Add to session'}
      >
        {source.approved ? '✓' : '+'}
      </button>
    </div>
  )
}

// ── ProcessingStep ────────────────────────────────────────────────────────────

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
    waiting: 'var(--muted2)',
    active:  'var(--accent)',
    done:    'var(--green)',
    error:   'var(--red)',
  }

  return (
    <div className="flex items-start gap-3 py-4 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
      <span
        className="text-sm mt-0.5 shrink-0"
        style={{ color: colorMap[status], fontFamily: 'var(--font-mono)' }}
      >
        {iconMap[status]}
      </span>
      <div>
        <p
          className="text-sm"
          style={{
            color: status === 'waiting' ? 'var(--muted)' : 'var(--ink2)',
            fontFamily: 'var(--font-ui)',
          }}
        >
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

// ── ResearchProduct ───────────────────────────────────────────────────────────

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
    <div>
      {/* Summary */}
      <section className="mb-5">
        <p className="eyebrow mb-5">Summary</p>
        <p
          className="leading-relaxed"
          style={{
            fontFamily: 'var(--font-body)',
            fontSize: '1.0625rem',
            lineHeight: '1.78',
            color: 'var(--ink2)',
          }}
        >
          {session.summary}
        </p>
      </section>

      <hr className="rule mb-5" />

      {/* Themes */}
      {session.themes.length > 0 && (
        <section className="mb-5">
          <p className="eyebrow mb-5">Key Themes</p>
          <div className="space-y-3">
            {session.themes.map((theme, i) => (
              <div
                key={i}
                className="rounded-xl border overflow-hidden transition-colors"
                style={{
                  borderColor: expandedTheme === i ? 'var(--border2)' : 'var(--border)',
                  background: expandedTheme === i ? 'var(--surface)' : 'var(--surface2)',
                  boxShadow: expandedTheme === i ? '0 1px 4px rgba(26,25,22,0.05)' : 'none',
                }}
              >
                <button
                  className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer"
                  onClick={() => setExpandedTheme(expandedTheme === i ? null : i)}
                  aria-expanded={expandedTheme === i}
                >
                  <span
                    className="text-sm font-semibold leading-snug"
                    style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)' }}
                  >
                    {theme.title}
                  </span>
                  <span
                    className="shrink-0 text-base leading-none"
                    style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
                  >
                    {expandedTheme === i ? '−' : '+'}
                  </span>
                </button>
                {expandedTheme === i && (
                  <div className="px-5 pb-5 border-t" style={{ borderColor: 'var(--border)' }}>
                    <p
                      className="mt-4 leading-relaxed"
                      style={{
                        fontFamily: 'var(--font-body)',
                        fontSize: '0.9375rem',
                        lineHeight: '1.75',
                        color: 'var(--ink2)',
                      }}
                    >
                      {theme.description}
                    </p>
                    {theme.citations.length > 0 && (
                      <div className="mt-4 space-y-3">
                        {theme.citations.map((c, ci) => {
                          const { sourceId, excerpt } = normalizeCitation(c)
                          if (!excerpt) return null
                          // Clean up filename-style sourceIds to be readable
                          const source = sourceId
                            .replace(/\.en\.txt$/, '')
                            .replace(/_/g, ' ')
                            .replace(/\s{2,}/g, ' ')
                            .trim()
                          return (
                            <blockquote
                              key={ci}
                              className="pl-4 border-l-2 text-sm leading-relaxed italic"
                              style={{
                                borderColor: 'var(--accent)',
                                color: 'var(--muted)',
                                fontFamily: 'var(--font-body)',
                              }}
                            >
                              &ldquo;{excerpt}&rdquo;
                              {source && (
                                <span
                                  className="not-italic block mt-1 text-xs"
                                  style={{ color: 'var(--muted2)', fontFamily: 'var(--font-mono)' }}
                                >
                                  — {source}
                                </span>
                              )}
                            </blockquote>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <hr className="rule mb-5" />

      {/* Takeaways */}
      {session.takeaways.length > 0 && (
        <section className="mb-5">
          <p className="eyebrow mb-5">Actionable Takeaways</p>
          <ul className="space-y-4">
            {session.takeaways.map((t, i) => (
              <li
                key={i}
                className="flex items-start gap-3"
                style={{ fontFamily: 'var(--font-body)', fontSize: '0.9375rem', lineHeight: '1.65', color: 'var(--ink2)' }}
              >
                <span
                  className="mt-1 shrink-0 text-xs font-mono"
                  style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', minWidth: 16 }}
                >
                  →
                </span>
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      <hr className="rule mb-5" />

      {/* Sources */}
      <section className="mb-5">
        <p className="eyebrow mb-5">Sources</p>
        <div className="space-y-1">
          {session.sources.filter(s => s.approved).map((s, i) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-baseline gap-3 py-2.5 border-b text-sm no-underline transition-colors group"
              style={{ borderColor: 'var(--border)', color: 'var(--ink2)' }}
            >
              <span
                className="shrink-0 text-xs"
                style={{ color: 'var(--muted2)', fontFamily: 'var(--font-mono)', minWidth: 20 }}
              >
                {i + 1}.
              </span>
              <span
                className="flex-1 leading-snug group-hover:underline decoration-1 underline-offset-2"
                style={{ fontFamily: 'var(--font-ui)', textDecorationColor: 'var(--accent)' }}
              >
                {s.title}
              </span>
              <span
                className="shrink-0 text-xs hidden sm:block"
                style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
              >
                {s.channel}
              </span>
              <span style={{ color: 'var(--accent)', fontSize: '0.75rem' }}>↗</span>
            </a>
          ))}
        </div>
      </section>

      {/* Tags */}
      {session.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-5">
          {session.tags.map(tag => (
            <span
              key={tag}
              className="text-xs px-2.5 py-1 rounded-full border"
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

      <hr className="rule mb-5" />

      {/* Save to vault */}
      <div
        className="p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          background: 'var(--surface)',
          borderColor: saved ? 'var(--green)' : 'var(--border)',
          boxShadow: '0 1px 3px rgba(26,25,22,0.04)',
        }}
      >
        <div>
          <p className="text-sm font-medium mb-0.5" style={{ color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}>
            {saved ? 'Saved to Obsidian vault' : 'Save to Obsidian vault'}
          </p>
          {session.vaultPath && (
            <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
              {session.vaultPath.split('/').slice(-2).join('/')}
            </p>
          )}
          {saveError && (
            <p className="text-xs mt-0.5" style={{ color: 'var(--red)', fontFamily: 'var(--font-ui)' }}>
              {saveError}
            </p>
          )}
        </div>
        <div className="flex items-center gap-4 shrink-0">
          {session.notebookUrl && (
            <a
              href={session.notebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs no-underline transition-opacity hover:opacity-70"
              style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
            >
              ↗ NotebookLM
            </a>
          )}
          {!saved ? (
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50 min-h-[44px] min-w-[44px]"
              style={{
                background: 'var(--accent)',
                color: '#faf9f6',
                fontFamily: 'var(--font-ui)',
                letterSpacing: '0.02em',
              }}
            >
              {saving ? 'Saving…' : 'Save to Vault →'}
            </button>
          ) : (
            <span className="text-xs" style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>
              ✓ saved
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

function stepIndex(status: string): number {
  return ['curating', 'processing', 'synthesizing', 'complete'].indexOf(status)
}

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [session, setSession] = useState<ResearchSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [pipelineRunning, setPipelineRunning] = useState(false)
  const [deleting, setDeleting] = useState(false)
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

  async function handleDelete() {
    if (!session) return
    const hasVault = !!session.vaultPath
    const msg = hasVault
      ? 'Delete this session and its Obsidian vault entry?'
      : 'Delete this research session?'
    if (!confirm(msg)) return
    setDeleting(true)
    await fetch(`/api/sessions?id=${session.id}`, { method: 'DELETE' })
    router.push('/')
  }

  async function runPipeline() {
    if (!session || pipelineRunning) return
    const approved = session.sources.filter(s => s.approved).map(s => s.id)
    if (approved.length === 0) return
    setPipelineRunning(true)
    try {
      await fetch('/api/transcripts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, sourceIds: approved }),
      })
      await fetchSession()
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
        <p className="text-sm" style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
          Session not found.
        </p>
        <button
          onClick={() => router.push('/')}
          className="text-sm cursor-pointer"
          style={{ color: 'var(--accent)', fontFamily: 'var(--font-ui)' }}
        >
          ← Back home
        </button>
      </div>
    )
  }

  const currentStep = stepIndex(session.status)
  const isBusy = pipelineRunning || (
    session.status !== 'curating' &&
    session.status !== 'complete' &&
    session.status !== 'error'
  )
  const approvedCount = session.sources.filter(s => s.approved).length

  return (
    <div className="page-wrapper pt-10 pb-20">

      {/* Back + header */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-5">
          <button
            onClick={() => router.push('/')}
            className="text-xs cursor-pointer transition-opacity hover:opacity-60"
            style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
          >
            ← back
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting || isBusy}
            className="text-xs cursor-pointer transition-opacity hover:opacity-70 disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ color: 'var(--red)', fontFamily: 'var(--font-ui)' }}
          >
            {deleting ? 'Deleting…' : session.vaultPath ? 'Delete session + vault' : 'Delete session'}
          </button>
        </div>
        <div className="flex items-start justify-between gap-4">
          <h1
            className="text-3xl sm:text-4xl leading-tight"
            style={{
              color: 'var(--ink)',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              flex: 1,
            }}
          >
            {session.topic}
          </h1>
          <span
            className="shrink-0 text-xs px-2.5 py-1 rounded-full border mt-1.5"
            style={{
              color: session.status === 'complete'
                ? 'var(--green)'
                : session.status === 'error'
                  ? 'var(--red)'
                  : 'var(--accent)',
              borderColor: session.status === 'complete'
                ? 'var(--green)'
                : session.status === 'error'
                  ? 'var(--red)'
                  : 'var(--accent)',
              fontFamily: 'var(--font-mono)',
              background: session.status === 'complete'
                ? 'var(--green-glow)'
                : 'transparent',
            }}
          >
            {session.status}
          </span>
        </div>
      </div>

      {/* Pipeline progress */}
      {(isBusy || currentStep > 0) && session.status !== 'complete' && (
        <div
          className="mb-5 p-5 rounded-xl border"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', boxShadow: '0 1px 4px rgba(26,25,22,0.05)' }}
        >
          <p className="eyebrow mb-4">Pipeline Progress</p>
          <ProcessingStep
            label="Downloading transcripts"
            status={currentStep > 1 ? 'done' : currentStep === 1 ? 'active' : 'waiting'}
            detail={
              currentStep === 1
                ? `${session.sources.filter(s => s.transcriptStatus === 'cleaned' || s.transcriptStatus === 'uploaded').length}/${approvedCount} complete`
                : undefined
            }
          />
          <ProcessingStep
            label="Cleaning transcripts"
            status={currentStep > 1 ? 'done' : currentStep === 1 ? 'active' : 'waiting'}
          />
          <ProcessingStep
            label="Uploading to NotebookLM"
            status={currentStep > 2 ? 'done' : currentStep === 2 ? 'active' : 'waiting'}
            detail={session.notebookUrl ? 'notebook created' : undefined}
          />
          <ProcessingStep
            label="Synthesizing across sources"
            status={currentStep > 2 ? 'active' : 'waiting'}
          />
        </div>
      )}

      {/* Source curation */}
      {session.status === 'curating' && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-5">
            <p className="eyebrow">
              Sources
              <span className="ml-2 normal-case font-normal" style={{ color: 'var(--muted2)' }}>
                — {approvedCount} selected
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
          <div className="flex gap-2 mb-2">
            <label htmlFor="custom-url" className="sr-only">Add YouTube URL</label>
            <input
              id="custom-url"
              value={customUrl}
              onChange={e => setCustomUrl(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addCustomUrl() }}
              placeholder="Paste a YouTube URL to add…"
              className="flex-1 px-4 py-2.5 rounded-lg text-xs outline-none transition-all"
              style={{
                background: 'var(--surface)',
                border: '1.5px solid var(--border)',
                color: 'var(--ink)',
                fontFamily: 'var(--font-ui)',
              }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent-dim)' }}
              onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
            />
            <button
              onClick={addCustomUrl}
              disabled={!customUrl.trim() || addingUrl}
              className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40 min-h-[44px] min-w-[44px] transition-colors"
              style={{
                background: 'var(--surface)',
                border: '1.5px solid var(--border)',
                color: 'var(--ink2)',
                fontFamily: 'var(--font-ui)',
              }}
            >
              Add
            </button>
          </div>

          {urlError && (
            <p className="text-xs mb-4 mt-1" style={{ color: 'var(--red)', fontFamily: 'var(--font-ui)' }}>
              {urlError}
            </p>
          )}

          {/* Start pipeline */}
          <button
            onClick={runPipeline}
            disabled={approvedCount === 0 || isBusy}
            className="w-full py-3.5 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed mt-4 min-h-[52px]"
            style={{
              background: 'var(--accent)',
              color: '#faf9f6',
              fontFamily: 'var(--font-ui)',
              letterSpacing: '0.02em',
              boxShadow: '0 1px 3px rgba(139,58,26,0.2)',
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

      {/* Floating chat — only when research is complete */}
      {session.status === 'complete' && (
        <ResearchChat sessionId={session.id} topic={session.topic} />
      )}

      {/* Error state */}
      {session.status === 'error' && (
        <div
          className="p-5 rounded-xl border"
          style={{ background: 'var(--surface)', borderColor: 'var(--red)' }}
        >
          <p className="text-sm font-semibold mb-2" style={{ color: 'var(--red)', fontFamily: 'var(--font-ui)' }}>
            Pipeline error
          </p>
          <p className="text-sm" style={{ color: 'var(--ink2)', fontFamily: 'var(--font-ui)' }}>
            {session.error ?? 'An unknown error occurred.'}
          </p>
          <button
            onClick={() => setSession({ ...session, status: 'curating' })}
            className="mt-4 text-sm cursor-pointer transition-opacity hover:opacity-70"
            style={{ color: 'var(--accent)', fontFamily: 'var(--font-ui)' }}
          >
            ← Return to curation
          </button>
        </div>
      )}
    </div>
  )
}
