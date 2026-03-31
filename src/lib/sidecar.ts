/**
 * Manages the notebooklm-mcp HTTP sidecar process.
 * Module-level state persists for the lifetime of the Next.js server process.
 */

import { spawn } from 'child_process'
import type { ChildProcess } from 'child_process'
import net from 'net'

let proc: ChildProcess | null = null
let _starting: Promise<void> | null = null

const PORT = parseInt(process.env.NOTEBOOKLM_MCP_PORT ?? '8000', 10)
const BIN  = process.env.NOTEBOOKLM_MCP_BIN ?? 'notebooklm-mcp'

function portBusy(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const sock = net.createConnection({ port, host: '127.0.0.1' })
    sock.on('connect', () => { sock.destroy(); resolve(true) })
    sock.on('error', () => resolve(false))
  })
}

async function _start(): Promise<void> {
  // Already managed by this process
  if (proc && !proc.killed) return

  // Already running externally (e.g. user started it manually)
  if (await portBusy(PORT)) return

  proc = spawn(BIN, ['--transport', 'http', '--port', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false,
  })

  proc.stdout?.on('data', (d: Buffer) => process.stdout.write(`[nlm-mcp] ${d}`))
  proc.stderr?.on('data', (d: Buffer) => process.stderr.write(`[nlm-mcp] ${d}`))

  proc.on('exit', code => {
    console.log(`[nlm-mcp] exited (code ${code})`)
    proc = null
  })
  proc.on('error', err => {
    console.error(`[nlm-mcp] failed to start: ${err.message}`)
    proc = null
  })

  // Clean up when Node exits
  process.once('exit', () => proc?.kill())

  // Wait for the port to become available (up to 5s)
  for (let i = 0; i < 10; i++) {
    await new Promise(r => setTimeout(r, 500))
    if (await portBusy(PORT)) return
  }
}

export function startSidecar(): Promise<void> {
  if (_starting) return _starting
  _starting = _start().finally(() => { _starting = null })
  return _starting
}

export function stopSidecar(): void {
  if (proc && !proc.killed) {
    proc.kill()
    proc = null
  }
}

export async function getSidecarStatus(): Promise<'running' | 'stopped'> {
  return (await portBusy(PORT)) ? 'running' : 'stopped'
}
