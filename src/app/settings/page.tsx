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
  const fieldId = label.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="py-6 border-b" style={{ borderColor: 'var(--border)' }}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-6">
        <div className="flex-1">
          <label
            htmlFor={fieldId}
            className="text-sm font-medium block mb-0.5"
            style={{ color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}
          >
            {label}
          </label>
          {description && (
            <p className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
              {description}
            </p>
          )}
        </div>
        <input
          id={fieldId}
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="sm:w-72 w-full px-3 py-2.5 rounded-lg text-xs outline-none transition-all min-h-[44px]"
          style={{
            background: 'var(--surface)',
            border: '1.5px solid var(--border)',
            color: 'var(--ink)',
            fontFamily: 'var(--font-mono)',
            boxShadow: '0 1px 2px rgba(26,25,22,0.03)',
          }}
          onFocus={e => {
            e.currentTarget.style.borderColor = 'var(--accent-dim)'
            e.currentTarget.style.boxShadow = '0 0 0 3px var(--accent-glow)'
          }}
          onBlur={e => {
            e.currentTarget.style.borderColor = 'var(--border)'
            e.currentTarget.style.boxShadow = '0 1px 2px rgba(26,25,22,0.03)'
          }}
        />
      </div>
    </div>
  )
}

function NotebookLMStatus() {
  const [status, setStatus] = useState<'checking' | 'running' | 'stopped'>('checking')
  const [acting, setActing] = useState(false)

  async function poll() {
    try {
      const res = await fetch('/api/sidecar')
      const data = await res.json()
      setStatus(data.status === 'running' ? 'running' : 'stopped')
    } catch {
      setStatus('stopped')
    }
  }

  useEffect(() => {
    poll()
    const interval = setInterval(poll, 5000)
    return () => clearInterval(interval)
  }, [])

  async function handleStart() {
    setActing(true)
    setStatus('checking')
    try {
      await fetch('/api/sidecar', { method: 'POST' })
      await poll()
    } finally {
      setActing(false)
    }
  }

  async function handleStop() {
    setActing(true)
    try {
      await fetch('/api/sidecar', { method: 'DELETE' })
      setStatus('stopped')
    } finally {
      setActing(false)
    }
  }

  const dotColor = status === 'running' ? 'var(--green)' : status === 'checking' ? 'var(--muted)' : 'var(--red)'
  const label    = status === 'running' ? 'running' : status === 'checking' ? 'checking…' : 'stopped'

  return (
    <div className="flex items-center justify-between py-3">
      <div className="flex items-center gap-2.5">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: dotColor }} />
        <span className="text-sm" style={{ color: 'var(--ink2)', fontFamily: 'var(--font-ui)' }}>
          NotebookLM MCP
        </span>
        <span className="text-xs" style={{ color: dotColor, fontFamily: 'var(--font-mono)' }}>
          {label}
        </span>
      </div>
      {status !== 'checking' && (
        <button
          onClick={status === 'running' ? handleStop : handleStart}
          disabled={acting}
          className="text-xs px-3 py-1.5 rounded-lg border cursor-pointer transition-all disabled:opacity-40"
          style={{
            fontFamily: 'var(--font-ui)',
            color: status === 'running' ? 'var(--red)' : 'var(--accent)',
            borderColor: status === 'running' ? 'var(--red)' : 'var(--accent)',
            background: 'transparent',
          }}
        >
          {acting ? '…' : status === 'running' ? 'Stop' : 'Start'}
        </button>
      )}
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
    <div className="page-wrapper pt-10 pb-20">

      {/* Header */}
      <div className="mb-5">
        <p className="eyebrow mb-3">Configuration</p>
        <h1
          className="text-3xl sm:text-4xl"
          style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontWeight: 700 }}
        >
          Settings
        </h1>
      </div>

      {/* Connection status */}
      <section className="mb-5">
        <p className="eyebrow mb-1">Connection Status</p>
        <div
          className="mt-4 rounded-xl border overflow-hidden"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: '0 1px 3px rgba(26,25,22,0.04)',
          }}
        >
          <div className="px-5 border-b" style={{ borderColor: 'var(--border)' }}>
            <NotebookLMStatus />
          </div>
          <div className="px-5 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2.5 py-3">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--green)' }} />
              <span className="text-sm" style={{ color: 'var(--ink2)', fontFamily: 'var(--font-ui)' }}>
                Obsidian
              </span>
              <span className="text-xs" style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>local filesystem</span>
            </div>
          </div>
          <div className="px-5">
            <div className="flex items-center gap-2.5 py-3">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--green)' }} />
              <span className="text-sm" style={{ color: 'var(--ink2)', fontFamily: 'var(--font-ui)' }}>
                yt-dlp
              </span>
              <span className="text-xs" style={{ color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>system binary</span>
            </div>
          </div>
        </div>
      </section>

      <hr className="rule mb-5" />

      {/* NotebookLM */}
      <section className="mb-5">
        <p className="eyebrow mb-1">NotebookLM</p>
        <p
          className="text-xs mt-2 mb-1"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}
        >
          Start the sidecar before using:
        </p>
        <pre
          className="text-xs px-4 py-3 rounded-lg mb-5 overflow-x-auto"
          style={{
            background: 'var(--surface3)',
            color: 'var(--accent)',
            fontFamily: 'var(--font-mono)',
            border: '1px solid var(--border)',
          }}
        >
          notebooklm-mcp --transport http --port 8000
        </pre>
        <Field
          label="MCP Server URL"
          description="HTTP endpoint for the notebooklm-mcp sidecar"
          value={settings.notebooklmMcpUrl}
          onChange={set('notebooklmMcpUrl')}
          placeholder="http://127.0.0.1:8000/mcp"
        />
      </section>

      <hr className="rule mb-5" />

      {/* Obsidian */}
      <section className="mb-5">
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

      <hr className="rule mb-5" />

      {/* Preferences */}
      <section className="mb-5">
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
        className="px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer transition-all min-h-[52px]"
        style={{
          background: saved ? 'var(--green-glow)' : 'var(--accent)',
          color: saved ? 'var(--green)' : '#faf9f6',
          border: saved ? '1.5px solid var(--green)' : '1.5px solid transparent',
          fontFamily: 'var(--font-ui)',
          letterSpacing: '0.02em',
          boxShadow: saved ? 'none' : '0 1px 3px rgba(139,58,26,0.2)',
        }}
      >
        {saved ? '✓ Settings saved' : 'Save Settings'}
      </button>

      {/* Auth note */}
      <p className="text-sm mt-5" style={{ color: 'var(--muted)', fontFamily: 'var(--font-body)' }}>
        The NotebookLM sidecar starts automatically with the app. If you see auth errors,
        run <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent)', fontSize: '0.8125rem' }}>nlm login</code> in
        your terminal then use the Start button above.
      </p>
    </div>
  )
}
