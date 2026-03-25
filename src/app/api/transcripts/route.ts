import { NextRequest, NextResponse } from 'next/server'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync, readdirSync } from 'fs'
import path from 'path'
import { getSession, saveSession } from '@/lib/sessions'

const execFileAsync = promisify(execFile)

const TRANSCRIPTS_DIR = process.env.TRANSCRIPTS_DIR
  ?? path.join(process.cwd(), '..', 'researchmachine', 'transcripts')

const CLEAN_VTT_SCRIPT = process.env.CLEAN_VTT_SCRIPT
  ?? path.join(process.cwd(), '..', 'researchmachine', 'clean_vtt.py')

async function downloadTranscript(url: string, outputTemplate: string): Promise<string | null> {
  try {
    await execFileAsync('yt-dlp', [
      '--write-auto-subs',
      '--sub-langs', 'en',
      '--sub-format', 'vtt',
      '--skip-download',
      '--no-warnings',
      '--output', outputTemplate,
      url,
    ], { timeout: 60_000 })

    // Find the .vtt file yt-dlp wrote
    const dir = path.dirname(outputTemplate)
    const files = existsSync(dir) ? readdirSync(dir) : []
    // yt-dlp appends .en.vtt to the output template base
    const base = path.basename(outputTemplate, '.%(ext)s')
    const vtt = files.find(f => f.startsWith(base) && f.endsWith('.vtt'))
    return vtt ? path.join(dir, vtt) : null
  } catch (err) {
    console.error('[transcript download]', err)
    return null
  }
}

async function cleanVtt(vttPath: string): Promise<string> {
  const txtPath = vttPath.replace(/\.vtt$/, '.txt')
  await execFileAsync('python3', [CLEAN_VTT_SCRIPT, vttPath, txtPath], { timeout: 15_000 })
  return txtPath
}

export async function POST(req: NextRequest) {
  try {
    const { sessionId, sourceIds } = await req.json() as { sessionId: string; sourceIds: string[] }

    const session = getSession(sessionId)
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    // Update status to processing
    session.status = 'processing'
    session.updatedAt = new Date().toISOString()
    saveSession(session)

    const results: Record<string, { status: string; path?: string; error?: string }> = {}

    for (const sourceId of sourceIds) {
      const source = session.sources.find(s => s.id === sourceId)
      if (!source) continue

      // Mark downloading
      source.transcriptStatus = 'downloading'
      source.error = undefined
      saveSession(session)

      const safeTitle = source.title.replace(/[^a-z0-9]/gi, '_').slice(0, 60)
      const outputTemplate = path.join(TRANSCRIPTS_DIR, `${safeTitle}.%(ext)s`)

      const vttPath = await downloadTranscript(source.url, outputTemplate)

      if (!vttPath) {
        source.transcriptStatus = 'error'
        source.error = 'Failed to download transcript'
        saveSession(session)
        results[sourceId] = { status: 'error', error: 'Failed to download transcript' }
        continue
      }

      source.transcriptStatus = 'cleaning'
      saveSession(session)

      try {
        const txtPath = await cleanVtt(vttPath)
        source.transcriptStatus = 'cleaned'
        source.transcriptPath = txtPath
        saveSession(session)
        results[sourceId] = { status: 'cleaned', path: txtPath }
      } catch (err) {
        source.transcriptStatus = 'error'
        source.error = err instanceof Error ? err.message : 'VTT cleaning failed'
        saveSession(session)
        results[sourceId] = { status: 'error', error: source.error }
      }
    }

    return NextResponse.json({ sessionId, results })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/transcripts]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
