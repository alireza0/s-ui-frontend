import { describe, it, expect } from 'vitest'
import {
  collectKnownGroups,
  getGroupTemplate,
  hasGroupTemplate,
  parseGroupTemplates,
  serializeGroupTemplates,
  setGroupTemplate,
} from './subTemplateGroups'

describe('subTemplateGroups helpers', () => {
  it('handles empty or whitespace-only input', () => {
    expect(parseGroupTemplates(undefined)).toEqual({ map: Object.create(null), invalid: false })
    expect(parseGroupTemplates('')).toEqual({ map: Object.create(null), invalid: false })
    expect(parseGroupTemplates('   \n\t  ')).toEqual({ map: Object.create(null), invalid: false })
  })

  it('parses valid JSON object, trims keys, and drops blank values', () => {
    const raw = JSON.stringify({
      ' residential ': 'mixed-port: 7890\n',
      empty: '   ',
      vip: 'mixed-port: 7892\n',
    })
    const parsed = parseGroupTemplates(raw)
    expect(parsed.invalid).toBe(false)
    expect({ ...parsed.map }).toEqual({
      residential: 'mixed-port: 7890\n',
      vip: 'mixed-port: 7892\n',
    })
  })

  it('flags malformed JSON, arrays, null, empty keys, duplicate-after-trim keys, and non-string values as invalid', () => {
    const badInputs = [
      '{bad',
      '[]',
      'null',
      '"str"',
      '{"vip": 123}',
      '{"vip": {}}',
      '{"": "port: 1\\n"}',
      '{"   ": "port: 1\\n"}',
      '{"a": "port: 1\\n", " a ": "port: 2\\n"}',
      '{"a": "port: 1\\n", " a ": "   "}',
    ]
    for (const bad of badInputs) {
      const parsed = parseGroupTemplates(bad)
      expect(parsed.invalid, bad).toBe(true)
      expect(Object.keys(parsed.map)).toEqual([])
    }
  })

  it('safely handles Object.prototype key names like __proto__, constructor, and toString', () => {
    const empty = parseGroupTemplates('')
    expect(getGroupTemplate(empty.map, 'constructor')).toBe('')
    expect(getGroupTemplate(empty.map, 'toString')).toBe('')
    expect(hasGroupTemplate(empty.map, 'constructor')).toBe(false)

    const withProto = setGroupTemplate('', '__proto__', 'mixed-port: 7890\n')
    const withCtor = setGroupTemplate(withProto, 'constructor', 'mixed-port: 7891\n')
    const parsed = parseGroupTemplates(withCtor)
    expect(parsed.invalid).toBe(false)
    expect(hasGroupTemplate(parsed.map, '__proto__')).toBe(true)
    expect(getGroupTemplate(parsed.map, '__proto__')).toBe('mixed-port: 7890\n')
    expect(getGroupTemplate(parsed.map, 'constructor')).toBe('mixed-port: 7891\n')
  })

  it('serializes deterministically with sorted keys and returns empty string when empty', () => {
    expect(serializeGroupTemplates({})).toBe('')
    expect(serializeGroupTemplates({ a: '   ' })).toBe('')
    expect(
      serializeGroupTemplates({
        zeta: 'port: 2\n',
        alpha: 'port: 1\n',
      }),
    ).toBe('{\n  "alpha": "port: 1\\n",\n  "zeta": "port: 2\\n"\n}')
  })

  it('updates and deletes a single group while preserving other groups', () => {
    const step1 = setGroupTemplate('', 'residential', 'mixed-port: 7890\n')
    const step2 = setGroupTemplate(step1, 'vip', 'mixed-port: 7891\n')
    expect({ ...parseGroupTemplates(step2).map }).toEqual({
      residential: 'mixed-port: 7890\n',
      vip: 'mixed-port: 7891\n',
    })

    const step3 = setGroupTemplate(step2, 'residential', '')
    expect({ ...parseGroupTemplates(step3).map }).toEqual({
      vip: 'mixed-port: 7891\n',
    })

    const step4 = setGroupTemplate(step3, 'vip', '   ')
    expect(step4).toBe('')
  })

  it('collects unique sorted groups from clients, overrides, and newly added groups', () => {
    const groups = collectKnownGroups(
      [{ group: 'aigarage' }, { group: '' }, { group: ' residential ' }, {}],
      { vip: 'port: 7890\n', aigarage: 'port: 7891\n' },
      ['beta', 'vip'],
    )
    expect(groups).toEqual(['aigarage', 'beta', 'residential', 'vip'])
  })
})
