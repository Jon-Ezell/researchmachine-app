import { NextRequest, NextResponse } from 'next/server'
import fs from 'fs'
import { getAllSessions, getSession, saveSession, deleteSession } from '@/lib/sessions'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (id) {
    const session = getSession(id)
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(session)
  }

  return NextResponse.json({ sessions: getAllSessions() })
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { id, ...patch } = body

    if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

    const session = getSession(id)
    if (!session) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const updated = { ...session, ...patch, updatedAt: new Date().toISOString() }
    saveSession(updated)

    return NextResponse.json(updated)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  // Delete vault file if it exists
  const session = getSession(id)
  if (session?.vaultPath) {
    try { fs.unlinkSync(session.vaultPath) } catch { /* file already gone, ignore */ }
  }

  deleteSession(id)
  return NextResponse.json({ ok: true })
}
