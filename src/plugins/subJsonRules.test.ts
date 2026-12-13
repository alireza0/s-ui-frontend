import { describe, expect, it } from 'vitest'
import { RouteRule, categoryRuleSets, normalizeRouteRules, setCategoryRuleSets } from './subJsonRules'

const sniff: RouteRule = { action: 'sniff' }
const dns: RouteRule = { protocol: 'dns', action: 'hijack-dns' }

describe('subJsonRules', () => {
  it('matches every selector\'s domain sets before any IP set', () => {
    let rules = setCategoryRuleSets([sniff], 'direct', ['geosite-private', 'geoip-private', 'geosite-cn', 'geoip-cn'])
    rules = setCategoryRuleSets(rules, 'proxy', ['geosite-google', 'geoip-google', 'geosite-google-play'])
    expect(rules).toEqual([
      sniff,
      { rule_set: ['geosite-private', 'geosite-cn'], action: 'route', outbound: 'direct' },
      { rule_set: ['geosite-google', 'geosite-google-play'], action: 'route', outbound: 'proxy' },
      { rule_set: ['geoip-private', 'geoip-cn'], action: 'route', outbound: 'direct' },
      { rule_set: ['geoip-google'], action: 'route', outbound: 'proxy' },
    ])
    expect(categoryRuleSets(rules, 'direct')).toEqual(['geosite-private', 'geosite-cn', 'geoip-private', 'geoip-cn'])
    expect(categoryRuleSets(rules, 'proxy')).toEqual(['geosite-google', 'geosite-google-play', 'geoip-google'])
  })

  it('keeps a selector\'s place when its sets change, and drops it when emptied', () => {
    let rules = setCategoryRuleSets([], 'block', ['geosite-ads'])
    rules = setCategoryRuleSets(rules, 'direct', ['geosite-ir', 'geoip-ir'])
    rules = setCategoryRuleSets(rules, 'block', ['geosite-ads', 'geosite-private'])
    expect(rules[0]).toEqual({ rule_set: ['geosite-ads', 'geosite-private'], action: 'reject' })

    rules = setCategoryRuleSets(rules, 'direct', ['geosite-ir'])
    expect(rules).toEqual([
      { rule_set: ['geosite-ads', 'geosite-private'], action: 'reject' },
      { rule_set: ['geosite-ir'], action: 'route', outbound: 'direct' },
    ])
    expect(setCategoryRuleSets(rules, 'block', [])).toEqual([
      { rule_set: ['geosite-ir'], action: 'route', outbound: 'direct' },
    ])
  })

  it('leaves rules written in the editor where they are', () => {
    const custom: RouteRule = { rule_set: ['geoip-cn'], outbound: 'direct', network: 'udp' } as RouteRule
    const rules = setCategoryRuleSets([dns, custom], 'proxy', ['geosite-google', 'geoip-google'])
    expect(rules).toEqual([
      dns,
      custom,
      { rule_set: ['geosite-google'], action: 'route', outbound: 'proxy' },
      { rule_set: ['geoip-google'], action: 'route', outbound: 'proxy' },
    ])
    expect(categoryRuleSets(rules, 'direct')).toEqual([])
  })

  it('splits rules saved before the change', () => {
    const saved: RouteRule[] = [
      sniff,
      { rule_set: ['geosite-cn', 'geoip-cn'], action: 'route', outbound: 'direct' },
      { rule_set: ['geosite-google', 'geoip-google'], outbound: 'proxy' },
      { rule_set: ['geoip-private'], action: 'reject' },
      dns,
    ]
    expect(normalizeRouteRules(saved)).toEqual([
      dns,
      sniff,
      { rule_set: ['geosite-cn'], action: 'route', outbound: 'direct' },
      { rule_set: ['geosite-google'], outbound: 'proxy' },
      { rule_set: ['geoip-cn'], action: 'route', outbound: 'direct' },
      { rule_set: ['geoip-google'], outbound: 'proxy' },
      { rule_set: ['geoip-private'], action: 'reject' },
    ])
  })

  it('leaves rules already in order untouched', () => {
    const rules: RouteRule[] = [
      sniff,
      { rule_set: ['geosite-cn'], action: 'route', outbound: 'direct' },
      { rule_set: ['geoip-cn'], action: 'route', outbound: 'direct' },
    ]
    expect(normalizeRouteRules(rules)).toEqual(rules)
  })
})
