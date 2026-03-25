import fs from 'fs'
import path from 'path'
import { ResearchSession } from './types'

const SESSIONS_FILE = path.join(process.cwd(), 'data', 'sessions.json')

function read(): ResearchSession[] {
  try {
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    return parsed.sessions ?? []
  } catch {
    return []
  }
}

function write(sessions: ResearchSession[]): void {
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify({ sessions }, null, 2), 'utf-8')
}

export function getAllSessions(): ResearchSession[] {
  return read().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function getSession(id: string): ResearchSession | null {
  return read().find(s => s.id === id) ?? null
}

export function saveSession(session: ResearchSession): void {
  const sessions = read()
  const idx = sessions.findIndex(s => s.id === session.id)
  if (idx >= 0) {
    sessions[idx] = session
  } else {
    sessions.push(session)
  }
  write(sessions)
}

export function deleteSession(id: string): void {
  const sessions = read().filter(s => s.id !== id)
  write(sessions)
}

export function updateSession(id: string, patch: Partial<ResearchSession>): ResearchSession | null {
  const sessions = read()
  const idx = sessions.findIndex(s => s.id === id)
  if (idx < 0) return null
  sessions[idx] = { ...sessions[idx], ...patch, updatedAt: new Date().toISOString() }
  write(sessions)
  return sessions[idx]
}
