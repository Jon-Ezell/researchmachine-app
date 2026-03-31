import { NextRequest, NextResponse } from 'next/server'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { randomUUID } from 'crypto'
import { saveSession } from '@/lib/sessions'
import type { ResearchSession, Source } from '@/lib/types'

const execFileAsync = promisify(execFile)

// yt-dlp may not be on PATH in the Next.js server process (common on macOS/Homebrew)
const YT_DLP = process.env.YT_DLP_PATH ?? '/opt/homebrew/bin/yt-dlp'

function parseLine(line: string): Source | null {
  try {
    const obj = JSON.parse(line)
    if (!obj.id) return null

    // thumbnails is an array; pick the highest-res one
    const thumbnail =
      obj.thumbnail ??
      (Array.isArray(obj.thumbnails) && obj.thumbnails.length > 0
        ? obj.thumbnails[obj.thumbnails.length - 1].url
        : `https://i.ytimg.com/vi/${obj.id}/hqdefault.jpg`)

    return {
      id: randomUUID(),
      videoId: obj.id,
      title: obj.title ?? 'Untitled',
      channel: obj.channel ?? obj.uploader ?? 'Unknown',
      url: obj.webpage_url ?? `https://www.youtube.com/watch?v=${obj.id}`,
      duration: typeof obj.duration === 'number' ? Math.round(obj.duration) : 0,
      thumbnailUrl: thumbnail,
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

    const { stdout } = await execFileAsync(YT_DLP, [
      `ytsearch${maxResults}:${topic}`,
      '--flat-playlist',
      '--dump-json',        // prints one JSON object per line
      '--no-warnings',
      '--skip-download',
    ], { timeout: 30_000 })

    const videos: Source[] = stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map(parseLine)
      .filter((v): v is Source => v !== null)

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
