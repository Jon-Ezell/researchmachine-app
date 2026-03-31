import { NextResponse } from 'next/server'
import { startSidecar, stopSidecar, getSidecarStatus } from '@/lib/sidecar'

export async function GET() {
  const status = await getSidecarStatus()
  return NextResponse.json({ status })
}

export async function POST() {
  await startSidecar()
  const status = await getSidecarStatus()
  return NextResponse.json({ status })
}

export async function DELETE() {
  stopSidecar()
  return NextResponse.json({ status: 'stopped' })
}
