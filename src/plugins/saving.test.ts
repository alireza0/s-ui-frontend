import { describe, it, expect } from 'vitest'
import { useSaving } from './saving'

describe('useSaving', () => {
  it('sends once while a save is under way, and again after it', async () => {
    const { saving, once } = useSaving()
    let sent = 0
    let finish: (ok: boolean) => void = () => {}
    const send = () => { sent++; return new Promise<boolean>(resolve => { finish = resolve }) }
    const first = once(send)
    expect(saving.value).toBe(true)
    expect(await once(send)).toBe(false)
    expect(sent).toBe(1)
    finish(true)
    expect(await first).toBe(true)
    expect(saving.value).toBe(false)
    void once(send)
    expect(sent).toBe(2)
  })

  it('is free again after a save that throws', async () => {
    const { saving, once } = useSaving()
    await expect(once(() => Promise.reject(new Error('x')))).rejects.toThrow('x')
    expect(saving.value).toBe(false)
  })
})
