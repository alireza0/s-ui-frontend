export interface ParsedGroupTemplates {
  map: Record<string, string>
  invalid: boolean
}

function emptyDict(): Record<string, string> {
  return Object.create(null) as Record<string, string>
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function getGroupTemplate(
  map: Record<string, string>,
  group: string,
): string {
  return Object.hasOwn(map, group) ? map[group] : ''
}

export function hasGroupTemplate(
  map: Record<string, string>,
  group: string,
): boolean {
  return Object.hasOwn(map, group)
}

/**
 * Parse a stored JSON object mapping client group names to raw templates.
 * Matches backend normalization: trims keys, drops whitespace-only values,
 * and flags malformed JSON, empty keys, duplicate keys after trimming, or
 * non-string values as invalid without throwing so the UI stays usable.
 */
export function parseGroupTemplates(raw?: string): ParsedGroupTemplates {
  const trimmed = (raw ?? '').trim()
  if (trimmed === '') {
    return { map: emptyDict(), invalid: false }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { map: emptyDict(), invalid: true }
  }

  if (!isPlainObject(parsed)) {
    return { map: emptyDict(), invalid: true }
  }

  const map = emptyDict()
  const seen = Object.create(null) as Record<string, true>
  for (const key of Object.keys(parsed).sort()) {
    const val = parsed[key]
    if (typeof val !== 'string') {
      return { map: emptyDict(), invalid: true }
    }
    const group = key.trim()
    if (group === '' || Object.hasOwn(seen, group)) {
      return { map: emptyDict(), invalid: true }
    }
    seen[group] = true
    if (val.trim() === '') {
      continue
    }
    map[group] = val
  }

  return { map, invalid: false }
}

/**
 * Serialize a group-template map deterministically with sorted keys.
 * Returns "" when no non-empty group overrides remain.
 */
export function serializeGroupTemplates(map: Record<string, string>): string {
  const normalized = emptyDict()
  for (const key of Object.keys(map).sort()) {
    const group = key.trim()
    const value = Object.hasOwn(map, key) ? map[key] : undefined
    if (group === '' || typeof value !== 'string' || value.trim() === '') {
      continue
    }
    normalized[group] = value
  }
  const keys = Object.keys(normalized)
  if (keys.length === 0) {
    return ''
  }
  return JSON.stringify(normalized, null, 2)
}

/**
 * Update or delete a single group's template while preserving all other groups.
 */
export function setGroupTemplate(
  raw: string | undefined,
  group: string,
  template: string,
): string {
  const normalizedGroup = group.trim()
  if (normalizedGroup === '') {
    return raw ?? ''
  }
  const { map } = parseGroupTemplates(raw)
  if (template.trim() === '') {
    delete map[normalizedGroup]
  } else {
    map[normalizedGroup] = template
  }
  return serializeGroupTemplates(map)
}

/**
 * Collect sorted unique group names from clients and existing template overrides.
 */
export function collectKnownGroups(
  clients: ReadonlyArray<{ group?: string }>,
  overrides: Record<string, string>,
  extraGroups: ReadonlyArray<string> = [],
): string[] {
  const set = new Set<string>()
  for (const client of clients) {
    const g = (client.group ?? '').trim()
    if (g !== '') set.add(g)
  }
  for (const key of Object.keys(overrides)) {
    const g = key.trim()
    if (g !== '') set.add(g)
  }
  for (const extra of extraGroups) {
    const g = extra.trim()
    if (g !== '') set.add(g)
  }
  return Array.from(set).sort()
}
