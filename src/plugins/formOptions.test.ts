import { describe, it, expect } from 'vitest'
import { fieldOption, shown } from './formOptions'

describe('fieldOption', () => {
  it('puts the initial value in and takes the dependents out with it', () => {
    const rule: Record<string, unknown> = { tag: 'a' }
    const option = () => fieldOption(rule, 'x', 'spoof', '', ['method'])
    expect(option().on).toBe(false)
    option().set(true)
    expect(rule).toEqual({ tag: 'a', spoof: '' })
    expect(option().on).toBe(true)
    rule.method = 'm'
    option().set(false)
    expect(rule).toEqual({ tag: 'a' })
  })

  it('shows for a field that is off or 0, and for a dependent on its own', () => {
    expect(fieldOption({ a: false }, 'x', 'a', true).on).toBe(true)
    expect(fieldOption({ a: 0 }, 'x', 'a', 0).on).toBe(true)
    expect(fieldOption({ b: '1s' }, 'x', 'a', true, ['b']).on).toBe(true)
  })

  // Clearing a field sets undefined: it stays on the form, and out of the config.
  it('keeps an emptied field on until it is switched off', () => {
    const data: Record<string, unknown> = {}
    const option = () => fieldOption(data, 'x', 'network')
    option().set(true)
    expect(option().on).toBe(true)
    expect(shown(data, 'other', 'network')).toBe(true)
    expect(JSON.stringify(data)).toBe('{}')
    option().set(false)
    expect('network' in data).toBe(false)
  })
})
