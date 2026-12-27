const unitSeconds: Record<string, number> = { ms: 0.001, s: 1, m: 60, h: 3600 }

// The seconds of a sing-box duration ("30s", "1m30s"); 0 for an empty one.
export function durationSeconds(duration?: string): number {
  let seconds = 0
  for (const [, value, unit] of (duration ?? '').matchAll(/([\d.]+)(ms|s|m|h)/g)) {
    seconds += Number(value) * unitSeconds[unit]
  }
  return seconds
}

// sing-box refuses a longest hop interval without a shortest one, and one
// that is below it.
export function hopIntervalConflict(min?: string, max?: string): boolean {
  const longest = durationSeconds(max)
  if (longest == 0) return false
  const shortest = durationSeconds(min)
  return shortest == 0 || shortest > longest
}
