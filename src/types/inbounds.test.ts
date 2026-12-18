import { describe, it, expect } from 'vitest'
import { InTypes, cloneInbound, createInbound } from './inbounds'
import type { Inbound } from './inbounds'

describe('cloneInbound', () => {
  const source = (): Inbound => createInbound(InTypes.VLESS, {
    id: 7,
    tag: 'vless-abc',
    listen_port: 30608,
    addrs: [
      { server: '2001:db8::1', server_port: 30608 },
      // A fronted address on its own port must keep that port.
      { server: 'cdn.example.com', server_port: 443 },
    ],
  })

  it('gives the copy a new id, tag and listen port', () => {
    const copy = cloneInbound(source(), 'vless-xyz', 52482)
    expect(copy.id).toBe(0)
    expect(copy.tag).toBe('vless-xyz')
    expect(copy.listen_port).toBe(52482)
  })

  it('saves the copy switched off', () => {
    const copy = cloneInbound({ ...source(), enable: true }, 'vless-xyz', 52482)
    expect(copy.enable).toBe(false)
  })

  it('moves addrs that followed the source port to the new listen port', () => {
    const copy = cloneInbound(source(), 'vless-xyz', 52482)
    expect(copy.addrs?.[0]).toEqual({ server: '2001:db8::1', server_port: 52482 })
  })

  it('leaves addrs on a custom port alone', () => {
    const copy = cloneInbound(source(), 'vless-xyz', 52482)
    expect(copy.addrs?.[1]).toEqual({ server: 'cdn.example.com', server_port: 443 })
  })

  it('does not modify the inbound it was cloned from', () => {
    const original = source()
    cloneInbound(original, 'vless-xyz', 52482)
    expect(original.addrs?.[0].server_port).toBe(30608)
    expect(original.listen_port).toBe(30608)
  })

  it('works for an inbound without addrs', () => {
    const plain = createInbound(InTypes.Mixed, { id: 3, tag: 'mixed-1', listen_port: 1080 })
    const copy = cloneInbound(plain, 'mixed-2', 2080)
    expect(copy.addrs).toBeUndefined()
    expect(copy.listen_port).toBe(2080)
  })
})
