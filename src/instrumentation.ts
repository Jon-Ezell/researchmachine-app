/**
 * Next.js instrumentation hook — runs once when the server starts.
 * Auto-starts the notebooklm-mcp sidecar so users don't need a separate terminal.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startSidecar } = await import('./lib/sidecar')
    await startSidecar()
  }
}
