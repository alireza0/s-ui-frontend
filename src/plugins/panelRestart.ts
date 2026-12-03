// Following the panel through a restart that may move it. A restored backup
// brings its own port, path, domain and certificates, so the panel can come
// back somewhere other than the page that asked for the restore.

// Where the web server listens, as api/importdb reports it after a restore.
export interface PanelAddress {
  domain: string
  port: number
  path: string
  tls: boolean
}

// What api/importdb answers with on success.
export interface ImportResult {
  // Cert/key settings the import emptied because this server cannot load them.
  clearedTls: string[]
  panel?: PanelAddress
  panelMoved?: boolean
}

// panelURL is the address the panel answers on, with the page's own host
// standing in for an unset domain.
export function panelURL(addr: PanelAddress, currentHostname: string): string {
  const protocol = addr.tls ? 'https:' : 'http:'
  const host = addr.domain !== '' ? addr.domain : currentHostname
  const defaultPort = addr.tls ? 443 : 80
  const port = addr.port > 0 && addr.port !== defaultPort ? `:${addr.port}` : ''
  const path = addr.path.startsWith('/') ? addr.path : `/${addr.path}`
  return `${protocol}//${host}${port}${path}`
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// waitForPanel resolves true once url answers at all -- any status counts, a
// login redirect included -- and false if it has not within timeoutMs. Only a
// same-origin url can be probed: the browser blocks the rest before it learns
// anything.
export async function waitForPanel(
  url: string,
  { timeoutMs = 60_000, intervalMs = 1_000, fetchFn = fetch }: { timeoutMs?: number, intervalMs?: number, fetchFn?: typeof fetch } = {},
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      await fetchFn(url, { cache: 'no-store', redirect: 'manual' })
      return true
    } catch {
      // Not listening yet.
    }
    await sleep(intervalMs)
  }
  return false
}
