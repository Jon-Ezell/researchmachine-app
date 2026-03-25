import { NextRequest, NextResponse } from 'next/server'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { randomUUID } from 'crypto'
import { saveSession } from '@/lib/sessions'
import type { ResearchSession, Source } from '@/lib/types'

const execFileAsync = promisify(execFile)

// Parse yt-dlp flat-playlist output line: "ID TITLE URL DURATION CHANNEL THUMBNAIL"
// We use --print with a template to get structured output
function parseLine(line: string): Partial<Source> | null {
  try {
    const obj = JSON.parse(line)
    return {
      id: randomUUID(),
      videoId: obj.id,
      title: obj.title ?? 'Untitled',
      channel: obj.channel ?? obj.uploader ?? 'Unknown',
      url: obj.webpage_url ?? `https://www.youtube.com/watch?v=${obj.id}`,
      duration: obj.duration ?? 0,
      thumbnailUrl: obj.thumbnail ?? `https://i.ytimg.com/vi/${obj.id}/hqdefault.jpg`,
      approved: true,
      transcriptPath: null,
      transcriptStatus: 'pending' as const,
    }
  } catch {
    return null
  }
}

export async function POST(req: NextRequest) {
  try {
    const { topic, maxResults = 10 } = await req.json()

    if (!topic?.trim()) {
      return NextResponse.json({ error: 'topic is required' }, { status: 400 })
    }

    const { stdout } = await execFileAsync('yt-dlp', [
      `ytsearch${maxResults}:${topic}`,
      '--flat-playlist',
      '--print', '%j',       // JSON per entry
      '--no-warnings',
      '--skip-download',
    ], { timeout: 30_000 })

    const videos: Source[] = stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(parseLine)
      .filter((v): v is Source => v !== null && !!v.videoId)

    // Create and persist the session
    const now = new Date().toISOString()
    const session: ResearchSession = {
      id: randomUUID(),
      topic: topic.trim(),
      createdAt: now,
      updatedAt: now,
      status: 'curating',
      sources: videos,
      notebookUrl: null,
      notebookId: null,
      vaultPath: null,
      tags: [],
      summary: null,
      themes: [],
      takeaways: [],
    }

    saveSession(session)

    return NextResponse.json({ sessionId: session.id, videos })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/search]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
