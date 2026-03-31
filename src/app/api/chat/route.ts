import { NextRequest } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { getSession } from '@/lib/sessions'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  const { sessionId, messages } = await req.json() as {
    sessionId: string
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
  }

  const session = getSession(sessionId)
  if (!session) {
    return new Response(JSON.stringify({ error: 'Session not found' }), { status: 404 })
  }

  // Build research context from the session's synthesis
  const themesText = session.themes.map(t =>
    `Theme: ${t.title}\n${t.description}`
  ).join('\n\n')

  const takeawaysText = session.takeaways.map((t, i) => `${i + 1}. ${t}`).join('\n')

  const sourcesText = session.sources
    .filter(s => s.approved)
    .map(s => `- ${s.title} (${s.channel})`)
    .join('\n')

  const systemPrompt = `You are a research assistant helping the user explore and interrogate a research synthesis they just generated.

Topic: "${session.topic}"

SUMMARY:
${session.summary}

KEY THEMES:
${themesText}

ACTIONABLE TAKEAWAYS:
${takeawaysText}

SOURCES USED:
${sourcesText}

Your role:
- Answer questions about this specific research
- Help the user go deeper on any theme or takeaway
- Draw connections between themes the user may not have noticed
- Be honest when a question goes beyond what the research covers
- Keep responses concise — 2–4 paragraphs max unless the user asks for more detail
- Never make up citations or quotes not present in the research above`

  const stream = await client.messages.stream({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    system: systemPrompt,
    messages,
  })

  // Stream the response as SSE
  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        if (
          chunk.type === 'content_block_delta' &&
          chunk.delta.type === 'text_delta'
        ) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`))
        }
      }
      controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      controller.close()
    },
  })

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
