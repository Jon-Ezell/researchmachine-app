export type SessionStatus =
  | 'discovering'
  | 'curating'
  | 'processing'
  | 'synthesizing'
  | 'complete'
  | 'error'

export type TranscriptStatus = 'pending' | 'downloading' | 'downloaded' | 'cleaning' | 'cleaned' | 'uploading' | 'uploaded' | 'error'

export interface Source {
  id: string
  videoId: string
  title: string
  channel: string
  url: string
  duration: number        // seconds
  thumbnailUrl: string
  approved: boolean
  transcriptPath: string | null
  transcriptStatus: TranscriptStatus
  error?: string
}

export interface Citation {
  sourceId: string
  excerpt: string
  timestamp?: string
}

export interface Theme {
  title: string
  description: string
  citations: Citation[]
}

export interface ResearchSession {
  id: string
  topic: string
  createdAt: string       // ISO datetime
  updatedAt: string
  status: SessionStatus
  sources: Source[]
  notebookUrl: string | null
  notebookId: string | null
  vaultPath: string | null
  tags: string[]
  summary: string | null
  themes: Theme[]
  takeaways: string[]
  error?: string
}

// API request/response shapes
export interface SearchRequest {
  topic: string
  maxResults?: number
}

export interface SearchResponse {
  sessionId: string
  videos: Omit<Source, 'approved' | 'transcriptPath' | 'transcriptStatus'>[]
}

export interface TranscriptRequest {
  sessionId: string
  sourceIds: string[]
}

export interface SynthesizeRequest {
  sessionId: string
}

export interface VaultSaveRequest {
  sessionId: string
}

export interface SessionsResponse {
  sessions: ResearchSession[]
}
