import type { Metadata } from 'next'
import './globals.css'
import Nav from '@/components/Nav'

export const metadata: Metadata = {
  title: 'Research Machine',
  description: 'YouTube → transcripts → NotebookLM → Obsidian vault. Research in minutes.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <Nav />
        <main className="relative z-10 flex-1">
          {children}
        </main>
      </body>
    </html>
  )
}
