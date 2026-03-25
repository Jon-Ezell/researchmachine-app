import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { getSession, saveSession } from '@/lib/sessions'
import { notebookCreate, sourceAdd, notebookQuery } from '@/lib/notebooklm'
import type { Theme } from '@/lib/types'

const anthropic = new Anthropic()

// Parse Claude's structured synthesis response into typed fields
function parseSynthesis(raw: string): {
  summary: string
  themes: Theme[]
  takeaways: string[]
  tags: string[]
} {
  // Claude returns a JSON block wrapped in markdown
  try {
    const jsonMatch = raw.match(/```json\s*([\s\S]+?)\s*```/)
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[1])
      return {
        summary: parsed.summary ?? '',
        themes: (parsed.themes ?? []).map((t: Record<string, unknown>) => ({
          title: t.title ?? '',
          description: t.description ?? '',
          citations: (t.citations ?? []) as [],
        })),
        takeaways: parsed.takeaways ?? [],
        tags: parsed.tags ?? [],
      }
    }
  } catch { /* fall through to text parsing */ }

  // Fallback: treat the whole thing as a summary
  return { summary: raw, themes: [], takeaways: [], tags: [] }
}

export async function POST(req: NextRequest) {
  try {
    const { sessionId } = await req.json() as { sessionId: string }

    const session = getSession(sessionId)
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const approvedSources = session.sources.filter(
      s => s.approved && s.transcriptStatus === 'cleaned' && s.transcriptPath
    )

    if (approvedSources.length === 0) {
      return NextResponse.json({ error: 'No cleaned transcripts available' }, { status: 400 })
    }

    session.status = 'synthesizing'
    session.updatedAt = new Date().toISOString()
    saveSession(session)

    // ── Step 1: Create NotebookLM notebook ───────────────────────────────────
    const { notebookId, url: notebookUrl } = await notebookCreate(
      `Research Machine: ${session.topic}`
    )
    session.notebookId = notebookId
    session.notebookUrl = notebookUrl
    saveSession(session)

    // ── Step 2: Upload transcripts ───────────────────────────────────────────
    for (const source of approvedSources) {
      source.transcriptStatus = 'uploading'
      saveSession(session)
      try {
        await sourceAdd(notebookId, source.transcriptPath!, source.title)
        source.transcriptStatus = 'uploaded'
      } catch (err) {
        source.transcriptStatus = 'error'
        source.error = err instanceof Error ? err.message : 'Upload failed'
      }
      saveSession(session)
    }

    // ── Step 3: Query NotebookLM for raw synthesis ───────────────────────────
    const synthesisPrompt = `
Analyze all uploaded transcripts and produce a comprehensive research synthesis on the topic: "${session.topic}".

Return a JSON block with this exact structure:
\`\`\`json
{
  "summary": "2-3 paragraph executive summary of the key findings",
  "themes": [
    {
      "title": "Theme name",
      "description": "1-2 paragraph explanation of this theme",
      "citations": [
        { "sourceId": "video title or identifier", "excerpt": "relevant quote or paraphrase" }
      ]
    }
  ],
  "takeaways": [
    "Actionable takeaway 1",
    "Actionable takeaway 2"
  ],
  "tags": ["tag1", "tag2", "tag3"]
}
\`\`\`

Include 3-6 themes, 4-8 takeaways, and 3-8 tags.
`.trim()

    const rawSynthesis = await notebookQuery(notebookId, synthesisPrompt)

    // ── Step 4: Use Claude to structure the output ───────────────────────────
    const structureMsg = await anthropic.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: `You are structuring a research synthesis. The following is raw synthesis content from NotebookLM about the topic: "${session.topic}".

Please extract and return a clean JSON block in exactly this format:
\`\`\`json
{
  "summary": "...",
  "themes": [{ "title": "...", "description": "...", "citations": [] }],
  "takeaways": ["...", "..."],
  "tags": ["...", "..."]
}
\`\`\`

Raw synthesis:
${rawSynthesis}`,
        },
      ],
    })

    const structuredText = structureMsg.content
      .filter(b => b.type === 'text')
      .map(b => (b as { type: 'text'; text: string }).text)
      .join('\n')

    const { summary, themes, takeaways, tags } = parseSynthesis(structuredText)

    session.summary = summary
    session.themes = themes
    session.takeaways = takeaways
    session.tags = tags
    session.status = 'complete'
    session.updatedAt = new Date().toISOString()
    saveSession(session)

    return NextResponse.json({ sessionId, summary, themes, takeaways, tags, notebookUrl })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/synthesize]', message)

    // Mark session as error
    try {
      const { sessionId } = await req.json().catch(() => ({ sessionId: null }))
      if (sessionId) {
        const s = getSession(sessionId)
        if (s) { s.status = 'error'; s.error = message; saveSession(s) }
      }
    } catch { /* best-effort */ }

    return NextResponse.json({ error: message }, { status: 500 })
  }
}
