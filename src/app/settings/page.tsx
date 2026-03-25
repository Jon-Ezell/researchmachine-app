'use client'

import { useState, useEffect } from 'react'

interface Settings {
  obsidianVaultPath: string
  transcriptsDir: string
  notebooklmMcpUrl: string
  maxResults: number
}

const DEFAULTS: Settings = {
  obsidianVaultPath: `${process.env.HOME ?? '~'}/researchmachine/vault/research`,
  transcriptsDir:    `${process.env.HOME ?? '~'}/researchmachine/transcripts`,
  notebooklmMcpUrl:  'http://127.0.0.1:8000/mcp',
  maxResults:        10,
}

function Field({
  label,
  description,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string
  description?: string
  value: string | number
  onChange: (v: string) => void
  type?: string
  placeholder?: string
}) {
  return (
    <div className="py-5 border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="flex items-start justify-between gap-6">
        <div className="flex-1">
          <p className="text-sm font-medium mb-0.5" style={{ color: 'var(--white)' }}>{label}</p>
          {description && (
            <p className="text-xs" style={{ color: 'var(--muted)' }}>{description}</p>
          )}
        </div>
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-64 px-3 py-2 rounded-lg text-xs outline-none transition-all"
          style={{
            background: 'var(--surface2)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            fontFamily: 'var(--font-mono)',
          }}
          onFocus={e => { e.currentTarget.style.borderColor = 'var(--amber-dim)' }}
          onBlur={e => { e.currentTarget.style.borderColor = 'var(--border)' }}
        />
      </div>
    </div>
  )
}

function ConnectionStatus({ url, label }: { url: string; label: string }) {
  const [status, setStatus] = useState<'checking' | 'ok' | 'error'>('checking')

  useEffect(() => {
    // For NotebookLM MCP, try a lightweight OPTIONS/GET
    fetch(url, { method: 'GET', signal: AbortSignal.timeout(3000) })
      .then(() => setStatus('ok'))
      .catch(() => setStatus('error'))
  }, [url])

  const colors = { checking: 'var(--muted)', ok: 'var(--green)', error: 'var(--red)' }
  const labels = { checking: 'checking…', ok: 'connected', error: 'not reachable' }

  return (
    <div className="flex items-center gap-2 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: colors[status] }} />
      <span style={{ color: colors[status] }}>{label}: {labels[status]}</span>
    </div>
  )
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('rm_settings')
    if (stored) {
      try { setSettings({ ...DEFAULTS, ...JSON.parse(stored) }) } catch { /* ignore */ }
    }
  }, [])

  function set(key: keyof Settings) {
    return (value: string) => {
      setSaved(false)
      setSettings(prev => ({ ...prev, [key]: key === 'maxResults' ? parseInt(value) || 10 : value }))
    }
  }

  function save() {
    localStorage.setItem('rm_settings', JSON.stringify(settings))
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="mb-8">
        <p className="eyebrow mb-2">Configuration</p>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--white)', fontFamily: 'var(--font-serif)' }}>
          Settings
        </h1>
      </div>

      {/* Connections status */}
      <div
        className="p-4 rounded-xl border mb-8 space-y-2"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <p className="eyebrow mb-3">Connection Status</p>
        <ConnectionStatus url={settings.notebooklmMcpUrl} label="NotebookLM MCP" />
        <div className="flex items-center gap-2 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--green)' }} />
          <span style={{ color: 'var(--green)' }}>Obsidian: local filesystem</span>
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--green)' }} />
          <span style={{ color: 'var(--green)' }}>yt-dlp: system binary</span>
        </div>
      </div>

      {/* NotebookLM */}
      <section className="mb-8">
        <p className="eyebrow mb-1">NotebookLM</p>
        <p className="text-xs mb-4" style={{ color: 'var(--muted)' }}>
          Start the sidecar: <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--amber)' }}>
            notebooklm-mcp --transport http --port 8000
          </code>
        </p>
        <Field
          label="MCP Server URL"
          description="HTTP endpoint for the notebooklm-mcp sidecar"
          value={settings.notebooklmMcpUrl}
          onChange={set('notebooklmMcpUrl')}
          placeholder="http://127.0.0.1:8000/mcp"
        />
      </section>

      {/* Obsidian */}
      <section className="mb-8">
        <p className="eyebrow mb-4">Obsidian Vault</p>
        <Field
          label="Vault research path"
          description="Where research notes are saved"
          value={settings.obsidianVaultPath}
          onChange={set('obsidianVaultPath')}
          placeholder="~/researchmachine/vault/research"
        />
        <Field
          label="Transcripts directory"
          description="Where downloaded .vtt and .txt files are stored"
          value={settings.transcriptsDir}
          onChange={set('transcriptsDir')}
          placeholder="~/researchmachine/transcripts"
        />
      </section>

      {/* Preferences */}
      <section className="mb-8">
        <p className="eyebrow mb-4">Preferences</p>
        <Field
          label="Max YouTube results"
          description="Number of videos to surface per search (8–15 recommended)"
          value={settings.maxResults}
          onChange={set('maxResults')}
          type="number"
          placeholder="10"
        />
      </section>

      {/* Save */}
      <button
        onClick={save}
        className="px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer transition-all"
        style={{
          background: saved ? 'var(--green-glow)' : 'var(--amber)',
          color: saved ? 'var(--green)' : 'var(--bg)',
          border: saved ? '1px solid var(--green)' : 'none',
          fontFamily: 'var(--font-mono)',
        }}
      >
        {saved ? '✓ saved' : 'Save settings'}
      </button>

      {/* Sidecar instructions */}
      <div
        className="mt-12 p-5 rounded-xl border"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <p className="eyebrow mb-3">Starting the NotebookLM sidecar</p>
        <p className="text-xs mb-3" style={{ color: 'var(--muted)' }}>
          The app needs the NotebookLM MCP server running as an HTTP sidecar. Run this in a terminal before starting the app:
        </p>
        <pre
          className="text-xs p-3 rounded-lg overflow-x-auto"
          style={{ background: 'var(--surface2)', color: 'var(--amber)', fontFamily: 'var(--font-mono)' }}
        >
          {`notebooklm-mcp --transport http --port 8000`}
        </pre>
        <p className="text-xs mt-3" style={{ color: 'var(--muted)' }}>
          Auth is already configured from your existing NotebookLM MCP setup.
          If you see auth errors, run <code style={{ color: 'var(--amber)' }}>nlm login</code> in the terminal.
        </p>
      </div>
    </div>
  )
}
