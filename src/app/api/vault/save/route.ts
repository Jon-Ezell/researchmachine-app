import { NextRequest, NextResponse } from 'next/server'
import { writeFileSync, mkdirSync } from 'fs'
import path from 'path'
import { getSession, saveSession } from '@/lib/sessions'

const VAULT_PATH = process.env.OBSIDIAN_VAULT_PATH
  ?? path.join(process.cwd(), '..', 'researchmachine', 'vault', 'research')

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80)
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function buildMarkdown(session: ReturnType<typeof getSession>): string {
  if (!session) return ''

  const date = session.createdAt.split('T')[0]
  const sources = session.sources.filter(s => s.approved)

  const frontmatter = [
    '---',
    `topic: "${session.topic}"`,
    `date: ${date}`,
    `status: complete`,
    `notebook_url: "${session.notebookUrl ?? ''}"`,
    `sources:`,
    ...sources.map(s => `  - title: "${s.title.replace(/"/g, '\\"')}"\n    url: "${s.url}"\n    channel: "${s.channel}"`),
    `tags: [research, ${session.tags.join(', ')}]`,
    '---',
  ].join('\n')

  const themesSection = session.themes.length
    ? `## Key Themes\n\n${session.themes.map(t =>
        `### ${t.title}\n\n${t.description}${
          t.citations.length
            ? '\n\n' + t.citations.map(c => `> "${c.excerpt}" — *${c.sourceId}*`).join('\n\n')
            : ''
        }`
      ).join('\n\n---\n\n')}`
    : ''

  const takeawaysSection = session.takeaways.length
    ? `## Actionable Takeaways\n\n${session.takeaways.map(t => `- ${t}`).join('\n')}`
    : ''

  const sourcesSection = `## Sources\n\n${sources.map(s =>
    `- [${s.title}](${s.url}) — ${s.channel} (${formatDuration(s.duration)})`
  ).join('\n')}`

  return [
    frontmatter,
    '',
    `# ${session.topic}`,
    '',
    `## Summary`,
    '',
    session.summary ?? '',
    '',
    themesSection,
    '',
    takeawaysSection,
    '',
    sourcesSection,
  ].filter(s => s !== null && s !== undefined).join('\n')
}

export async function POST(req: NextRequest) {
  try {
    const { sessionId } = await req.json() as { sessionId: string }

    const session = getSession(sessionId)
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }
    if (session.status !== 'complete') {
      return NextResponse.json({ error: 'Session must be complete before saving' }, { status: 400 })
    }

    const filename = `${slugify(session.topic)}.md`
    const fullPath = path.join(VAULT_PATH, filename)

    mkdirSync(VAULT_PATH, { recursive: true })
    writeFileSync(fullPath, buildMarkdown(session), 'utf-8')

    session.vaultPath = fullPath
    session.updatedAt = new Date().toISOString()
    saveSession(session)

    return NextResponse.json({ sessionId, vaultPath: fullPath, filename })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[/api/vault/save]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
