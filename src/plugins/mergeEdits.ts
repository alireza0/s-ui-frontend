type Plain = Record<string, unknown>

const isPlain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v)
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

// Puts what was edited in a page back on top of a newer config. `before` is the
// config the page was given, `edited` what it holds now and `stored` the config
// as it is now. Whatever the page did not touch comes from `stored`: it is
// going to be saved with the stamp of that one, and would otherwise take back
// what somebody else has changed. A list is taken as a whole.
export function mergeEdits(before: unknown, edited: unknown, stored: unknown): unknown {
  if (same(before, edited)) return stored
  if (!isPlain(edited) || !isPlain(stored)) return edited
  const old = isPlain(before) ? before : {}
  const merged: Plain = {}
  for (const key of new Set([...Object.keys(stored), ...Object.keys(edited)])) {
    const value = mergeEdits(old[key], edited[key], stored[key])
    if (value !== undefined) merged[key] = value
  }
  return merged
}
