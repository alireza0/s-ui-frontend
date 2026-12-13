export interface RouteRule {
  action?: string
  outbound?: string
  protocol?: string
  clash_mode?: string
  rule_set?: string[]
}

export type RuleCategory = 'proxy' | 'direct' | 'block'

const categories: RuleCategory[] = ['proxy', 'direct', 'block']

// Only the catalog's geoip-* sets are known to hold addresses. A custom set
// could hold either, and stays where the domain sets go, as it always did.
export const isIpRuleSet = (tag: string): boolean => tag.startsWith('geoip-')

// A rule the selectors own: nothing but its sets and where they lead. A rule
// with anything else in it was written in the editor and is left alone.
const isCategoryRule = (r: RouteRule, category: RuleCategory): boolean => {
  if (!Array.isArray(r.rule_set)) return false
  const keys = Object.keys(r)
  if (category === 'block') {
    return r.action === 'reject' && keys.every((k) => k === 'rule_set' || k === 'action')
  }
  return r.outbound === category &&
    (r.action === undefined || r.action === 'route') &&
    keys.every((k) => k === 'rule_set' || k === 'action' || k === 'outbound')
}

const isAnyCategoryRule = (r: RouteRule): boolean => categories.some((c) => isCategoryRule(r, c))

const isIpCategoryRule = (r: RouteRule): boolean =>
  isAnyCategoryRule(r) && r.rule_set!.length > 0 && r.rule_set!.every(isIpRuleSet)

const ruleWeight = (r: RouteRule): number => {
  if (r.protocol === 'dns') return 0
  if (r.action === 'sniff') return 1
  if (r.clash_mode === 'Direct') return 2
  if (r.clash_mode === 'Global') return 3
  if (isIpCategoryRule(r)) return 5
  return 4
}

// Array.prototype.sort is stable, so rules of the same weight keep the order
// they were in.
export const sortRouteRules = (rules: RouteRule[]): RouteRule[] =>
  [...rules].sort((a, b) => ruleWeight(a) - ruleWeight(b))

export const categoryRuleSets = (rules: RouteRule[] | undefined, category: RuleCategory): string[] => {
  const tags: string[] = []
  for (const r of rules ?? []) {
    if (!isCategoryRule(r, category)) continue
    for (const tag of r.rule_set!) if (!tags.includes(tag)) tags.push(tag)
  }
  return tags
}

const categoryRule = (category: RuleCategory, sets: string[]): RouteRule =>
  category === 'block'
    ? { rule_set: sets, action: 'reject' }
    : { rule_set: sets, action: 'route', outbound: category }

// setCategoryRuleSets gives a selector these sets: its domain rule takes the
// place of the one it had, its IP rule goes after every other rule.
export const setCategoryRuleSets = (rules: RouteRule[] | undefined, category: RuleCategory, tags: string[]): RouteRule[] => {
  const domainSets = tags.filter((t) => !isIpRuleSet(t))
  const ipSets = tags.filter(isIpRuleSet)
  const result: RouteRule[] = []
  let domainPlaced = false
  let ipPlaced = false
  for (const r of rules ?? []) {
    if (!isCategoryRule(r, category)) {
      result.push(r)
      continue
    }
    const ipOnly = r.rule_set!.length > 0 && r.rule_set!.every(isIpRuleSet)
    if (!ipOnly && !domainPlaced) {
      domainPlaced = true
      if (domainSets.length > 0) result.push(categoryRule(category, domainSets))
    } else if (ipOnly && !ipPlaced) {
      ipPlaced = true
      if (ipSets.length > 0) result.push(categoryRule(category, ipSets))
    }
  }
  if (!domainPlaced && domainSets.length > 0) result.push(categoryRule(category, domainSets))
  if (!ipPlaced && ipSets.length > 0) result.push(categoryRule(category, ipSets))
  return sortRouteRules(result)
}

// normalizeRouteRules brings rules saved before the split into this order:
// a selector rule holding both kinds of set becomes two.
export const normalizeRouteRules = (rules: RouteRule[]): RouteRule[] => {
  const result: RouteRule[] = []
  for (const r of rules) {
    if (isAnyCategoryRule(r)) {
      const domainSets = r.rule_set!.filter((t) => !isIpRuleSet(t))
      const ipSets = r.rule_set!.filter(isIpRuleSet)
      if (domainSets.length > 0 && ipSets.length > 0) {
        result.push({ ...r, rule_set: domainSets }, { ...r, rule_set: ipSets })
        continue
      }
    }
    result.push(r)
  }
  return sortRouteRules(result)
}
