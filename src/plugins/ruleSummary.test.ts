import { describe, it, expect } from 'vitest'
import { ruleConditions } from './ruleSummary'
import { actionKeys } from '@/types/rules'

const lines = (rule: object) => ruleConditions(rule, actionKeys).map(c => [c.key, c.text])

describe('ruleConditions', () => {
  it('leaves out the action and what is not set', () => {
    expect(lines({ type: 'simple', action: 'route', outbound: 'a', invert: false, domain: [], ip_is_private: false, port: [443] }))
      .toEqual([['port', '443']])
    expect(lines({ action: 'sniff' })).toEqual([])
  })

  it('shortens a long list', () => {
    expect(lines({ domain: ['a', 'b', 'c', 'd', 'e'], ip_is_private: true, clash_mode: 'Direct' }))
      .toEqual([['domain', 'a, b, c +2'], ['ip_is_private', ''], ['clash_mode', 'Direct']])
  })

  it('gives a logical rule a line for each sub rule', () => {
    expect(lines({
      type: 'logical', mode: 'or', action: 'reject', rules: [
        { rule_set: ['geo'], port: [80] },
        { type: 'logical', mode: 'and', rules: [{ network: 'udp' }, { ip_is_private: true, invert: true }] },
      ],
    })).toEqual([['', 'rule_set: geo; port: 80'], ['or', '(network: udp and !(ip_is_private))']])
  })
})
