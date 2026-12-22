import { describe, it, expect } from 'vitest'
import { mergeEdits } from './mergeEdits'

const before = { log: { level: 'info' }, route: { final: 'a', rule_set: [1] }, ntp: { enabled: true } }

describe('mergeEdits', () => {
  it('takes what somebody else changed and keeps what this page changed', () => {
    const edited = { log: { level: 'info' }, route: { final: 'b', rule_set: [1] }, ntp: { enabled: true } }
    const stored = { log: { level: 'warn', output: 'x' }, route: { final: 'a', rule_set: [1, 2] }, ntp: { enabled: true } }
    expect(mergeEdits(before, edited, stored)).toEqual({
      log: { level: 'warn', output: 'x' }, route: { final: 'b', rule_set: [1, 2] }, ntp: { enabled: true },
    })
  })
  it('knows a field that was removed on either side', () => {
    expect(mergeEdits(before, { ...before, ntp: undefined }, before)).toEqual({ log: before.log, route: before.route })
    expect(mergeEdits(before, { ...before, log: { level: 'debug' } }, { log: before.log, route: before.route }))
      .toEqual({ log: { level: 'debug' }, route: before.route })
  })
  it('gives the stored config when nothing was edited', () => {
    expect(mergeEdits(before, JSON.parse(JSON.stringify(before)), { log: {} })).toEqual({ log: {} })
  })
})
