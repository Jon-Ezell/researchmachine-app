/**
 * Thin client for the notebooklm-mcp HTTP sidecar.
 * Run `notebooklm-mcp --transport http --port 8000` before using.
 *
 * Implements JSON-RPC 2.0 over HTTP (streamable-http transport).
 */

const MCP_URL = process.env.NOTEBOOKLM_MCP_URL ?? 'http://127.0.0.1:8000/mcp'

let _sessionId: string | null = null

async function rpc(method: string, params: Record<string, unknown>): Promise<unknown> {
  const body = JSON.stringify({
    jsonrpc: '2.0',
    id: Date.now(),
    method: 'tools/call',
    params: {
      name: method,
      arguments: params,
    },
  })

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (_sessionId) headers['mcp-session-id'] = _sessionId

  const res = await fetch(MCP_URL, { method: 'POST', headers, body })

  // Capture session id for stateful sessions
  const sid = res.headers.get('mcp-session-id')
  if (sid) _sessionId = sid

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`NotebookLM MCP error ${res.status}: ${text}`)
  }

  const contentType = res.headers.get('content-type') ?? ''

  // SSE stream — collect all event data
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
  // Standard MCP response wraps result in result.content[0].text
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
