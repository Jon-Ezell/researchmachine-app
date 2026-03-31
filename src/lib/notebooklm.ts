/**
 * Thin client for the notebooklm-mcp HTTP sidecar.
 * Run `notebooklm-mcp --transport http --port 8000` before using.
 *
 * MCP streamable-http requires an initialize handshake to get a session ID
 * before any tool calls can be made.
 */

const MCP_URL = process.env.NOTEBOOKLM_MCP_URL ?? 'http://127.0.0.1:8000/mcp'

let _sessionId: string | null = null
let _initializing: Promise<void> | null = null

async function initialize(): Promise<void> {
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 0,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'researchmachine', version: '1.0.0' },
      },
    }),
  })

  const sid = res.headers.get('mcp-session-id')
  if (sid) _sessionId = sid

  // Consume body so the connection closes cleanly
  await res.text()

  // Send initialized notification
  if (_sessionId) {
    await fetch(MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'mcp-session-id': _sessionId,
      },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    }).catch(() => {/* notification, ignore errors */})
  }
}

async function ensureSession(): Promise<void> {
  if (_sessionId) return
  if (_initializing) return _initializing
  _initializing = initialize().finally(() => { _initializing = null })
  return _initializing
}

async function rpc(method: string, params: Record<string, unknown>): Promise<unknown> {
  await ensureSession()

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (_sessionId) headers['mcp-session-id'] = _sessionId

  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name: method, arguments: params },
    }),
  })

  // Refresh session ID if server rotates it
  const sid = res.headers.get('mcp-session-id')
  if (sid) _sessionId = sid

  if (!res.ok) {
    const text = await res.text()
    // Session expired — reset and retry once
    if (res.status === 400 && text.includes('session')) {
      _sessionId = null
      return rpc(method, params)
    }
    throw new Error(`NotebookLM MCP error ${res.status}: ${text}`)
  }

  const contentType = res.headers.get('content-type') ?? ''

  if (contentType.includes('text/event-stream')) {
    const text = await res.text()
    const lines = text.split('\n').filter(l => l.startsWith('data: '))
    let last: unknown = null
    for (const line of lines) {
      try { last = JSON.parse(line.slice(6)) } catch { /* skip */ }
    }
    return extractContent(last)
  }

  const json = await res.json()
  return extractContent(json)
}

function extractContent(json: unknown): unknown {
  if (!json || typeof json !== 'object') return json
  const j = json as Record<string, unknown>
  const result = j.result as Record<string, unknown> | undefined
  if (result?.content) {
    const content = result.content as Array<{ type: string; text?: string }>
    const textBlock = content.find(c => c.type === 'text')
    if (textBlock?.text) {
      try { return JSON.parse(textBlock.text) } catch { return textBlock.text }
    }
  }
  return result ?? json
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function notebookCreate(title: string): Promise<{ notebookId: string; url: string }> {
  const res = await rpc('notebook_create', { title }) as Record<string, unknown>
  return {
    notebookId: (res.notebook_id ?? res.id ?? '') as string,
    url: (res.url ?? res.notebook_url ?? '') as string,
  }
}

export async function sourceAdd(
  notebookId: string,
  filePath: string,
  title?: string
): Promise<{ sourceId: string }> {
  const res = await rpc('source_add', {
    notebook_id: notebookId,
    source_type: 'file',
    file_path: filePath,
    title: title ?? undefined,
  }) as Record<string, unknown>
  return { sourceId: (res.source_id ?? res.id ?? '') as string }
}

export async function notebookQuery(notebookId: string, query: string): Promise<string> {
  const res = await rpc('notebook_query', { notebook_id: notebookId, query })
  return typeof res === 'string' ? res : JSON.stringify(res)
}

export async function studioCreate(
  notebookId: string,
  artifactType: 'audio' | 'video' | 'infographic' | 'slides' | 'briefing_doc' | 'study_guide'
): Promise<{ studioId: string }> {
  const res = await rpc('studio_create', { notebook_id: notebookId, artifact_type: artifactType }) as Record<string, unknown>
  return { studioId: (res.studio_id ?? res.id ?? '') as string }
}

export async function studioStatus(studioId: string): Promise<{ status: string; url?: string }> {
  const res = await rpc('studio_status', { studio_id: studioId }) as Record<string, unknown>
  return { status: (res.status ?? 'unknown') as string, url: res.url as string | undefined }
}
