import { describe, it, expect } from 'vitest'
import { DefaultPaddingScheme, MaxBound, generatePaddingScheme, isDefaultPaddingScheme, isGeneratedPaddingScheme, paddingSchemeMode } from './paddingScheme'

// A generated scheme must keep the default's shape exactly -- same lines,
// same segments, same check marks, same fixed sizes -- and move only the
// ranges. The generator's tuning values (jitter, cap, minimum width) are
// deliberately not asserted: retuning the generator must not break this
// test. It mirrors the backend test in service/anytls_padding_test.go.
describe('generatePaddingScheme', () => {
  it('keeps the default shape and only moves ranges', () => {
    const seen = new Set<string>()
    for (let run = 0; run < 100; run++) {
      const scheme = generatePaddingScheme()
      expect(scheme).toHaveLength(DefaultPaddingScheme.length)
      const joined = scheme.join('\n')
      expect(joined).not.toBe(DefaultPaddingScheme.join('\n'))
      seen.add(joined)
      scheme.forEach((line, i) => {
        const [key, value] = line.split(/=(.*)/s).slice(0, 2)
        const [defKey, defValue] = DefaultPaddingScheme[i].split(/=(.*)/s).slice(0, 2)
        expect(key).toBe(defKey)
        if (defKey === 'stop') {
          expect(line).toBe(DefaultPaddingScheme[i])
          return
        }
        const segments = value.split(',')
        const defSegments = defValue.split(',')
        expect(segments).toHaveLength(defSegments.length)
        segments.forEach((segment, j) => {
          const def = /^(\d+)-(\d+)$/.exec(defSegments[j])
          if (!def || def[1] === def[2]) {
            expect(segment).toBe(defSegments[j])
            return
          }
          const match = /^(\d+)-(\d+)$/.exec(segment)
          expect(match, `segment ${segment}`).not.toBeNull()
          const lo = Number(match![1])
          const hi = Number(match![2])
          expect(lo).toBeGreaterThanOrEqual(10)
          expect(hi).toBeLessThanOrEqual(MaxBound)
          expect(hi).toBeGreaterThan(lo)
        })
      })
    }
    expect(seen.size).toBeGreaterThanOrEqual(90)
  })

  it('recognizes the default scheme', () => {
    expect(isDefaultPaddingScheme([...DefaultPaddingScheme])).toBe(true)
    expect(isDefaultPaddingScheme(generatePaddingScheme())).toBe(false)
    expect(isDefaultPaddingScheme([])).toBe(false)
    expect(isDefaultPaddingScheme(undefined)).toBe(false)
  })

  it('reads an empty field as the default side of the switch', () => {
    // Empty means the core default, so the switch must not call it random.
    expect(paddingSchemeMode(undefined)).toBe('default')
    expect(paddingSchemeMode([])).toBe('default')
    expect(paddingSchemeMode(['', '  '])).toBe('default')
    expect(paddingSchemeMode([...DefaultPaddingScheme])).toBe('default')
    expect(paddingSchemeMode(generatePaddingScheme())).toBe('random')
    expect(paddingSchemeMode(['stop=4', '0=20-20'])).toBe('custom')
  })

  it('recognizes generated schemes by shape', () => {
    // Enough runs to hit the cap and minimum-width corrections too.
    for (let run = 0; run < 2000; run++) {
      expect(isGeneratedPaddingScheme(generatePaddingScheme())).toBe(true)
    }
    expect(isGeneratedPaddingScheme(undefined)).toBe(false)
    expect(isGeneratedPaddingScheme([])).toBe(false)
    expect(isGeneratedPaddingScheme(['stop=4', '0=20-20'])).toBe(false)
  })

  it('reads a hand-edited scheme as custom, not random', () => {
    // Same line count as a generated scheme, but a range narrowed past
    // the generator's minimum width: no generator run produces it.
    const narrowed = [...DefaultPaddingScheme]
    narrowed[4] = '4=500-510'
    expect(isGeneratedPaddingScheme(narrowed)).toBe(false)
    expect(paddingSchemeMode(narrowed)).toBe('custom')
    // A dropped segment breaks the shape too.
    const dropped = [...DefaultPaddingScheme]
    dropped[2] = '2=400-500,c,500-1000'
    expect(paddingSchemeMode(dropped)).toBe('custom')
    // A fixed size is handshake-shaped; changing it is a hand edit.
    const fixed = [...DefaultPaddingScheme]
    fixed[1] = '0=40-40'
    expect(paddingSchemeMode(fixed)).toBe('custom')
    // A range moved past the jitter window keeps the shape but is a hand edit.
    const widened = [...DefaultPaddingScheme]
    widened[5] = '5=100-1300'
    expect(paddingSchemeMode(widened)).toBe('custom')
    // So is a bound off the generator's 10-step grid.
    const offGrid = [...DefaultPaddingScheme]
    offGrid[6] = '6=505-1000'
    expect(paddingSchemeMode(offGrid)).toBe('custom')
  })
})
