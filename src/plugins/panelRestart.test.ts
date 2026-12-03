import { describe, it, expect, vi } from 'vitest'
import { panelURL, waitForPanel } from './panelRestart'

describe('panelURL', () => {
  it('builds the address the restored settings describe', () => {
    expect(panelURL({ domain: 'panel.example.com', port: 2096, path: '/app/', tls: true }, 'ignored'))
      .toBe('https://panel.example.com:2096/app/')
  })

  it('falls back to the page host when the backup sets no domain', () => {
    expect(panelURL({ domain: '', port: 2095, path: '/', tls: false }, '203.0.113.7'))
      .toBe('http://203.0.113.7:2095/')
  })

  it('leaves out the default port of the protocol', () => {
    expect(panelURL({ domain: 'a.example', port: 443, path: '/', tls: true }, '')).toBe('https://a.example/')
    expect(panelURL({ domain: 'a.example', port: 80, path: '/', tls: false }, '')).toBe('http://a.example/')
    // 443 without TLS is not a default and must stay.
    expect(panelURL({ domain: 'a.example', port: 443, path: '/', tls: false }, '')).toBe('http://a.example:443/')
  })

  it('roots a relative path', () => {
    expect(panelURL({ domain: 'a.example', port: 2095, path: 'app/', tls: false }, '')).toBe('http://a.example:2095/app/')
  })
})

describe('waitForPanel', () => {
  it('returns as soon as the panel answers, whatever the status', async () => {
    const fetchFn = vi.fn()
      .mockRejectedValueOnce(new TypeError('connection refused'))
      .mockRejectedValueOnce(new TypeError('connection refused'))
      .mockResolvedValue(new Response(null, { status: 401 }))
    await expect(waitForPanel('http://panel/', { timeoutMs: 1_000, intervalMs: 1, fetchFn })).resolves.toBe(true)
    expect(fetchFn).toHaveBeenCalledTimes(3)
  })

  it('gives up once the deadline passes', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new TypeError('connection refused'))
    await expect(waitForPanel('http://panel/', { timeoutMs: 30, intervalMs: 5, fetchFn })).resolves.toBe(false)
  })
})
