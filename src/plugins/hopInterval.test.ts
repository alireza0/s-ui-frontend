import { describe, it, expect } from 'vitest'
import { durationSeconds, hopIntervalConflict } from './hopInterval'

describe('hop intervals', () => {
  it.each([[undefined, 0], ['', 0], ['30s', 30], ['1m30s', 90], ['500ms', 0.5]])('reads %j', (text, seconds) => {
    expect(durationSeconds(text)).toBe(seconds)
  })

  it.each([
    [undefined, undefined, false],
    ['30s', undefined, false],
    ['30s', '60s', false],
    ['30s', '30s', false],
    ['30s', '1m', false],
    [undefined, '60s', true],
    ['60s', '30s', true],
  ])('min %j, max %j: conflict %j', (min, max, conflict) => {
    expect(hopIntervalConflict(min, max)).toBe(conflict)
  })
})
