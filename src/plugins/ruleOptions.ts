type Fields = Record<string, unknown>

// The options of a rule that its form has no input for. An edit would drop them
// otherwise, be it only of the name. They belong to the action, and go with it
// when another one is chosen. `stored` is the rule as it was opened, `options`
// are the keys an action may have and `inputs` those the form has an input for,
// by action. In a logical rule everything next to its rules belongs to the
// action.
export function hiddenOptions(stored: Fields, action: string | undefined, options: string[], inputs: Record<string, string[]>): Fields {
  if ((stored.action ?? 'route') !== action) return {}
  const own = ['type', 'mode', 'rules', 'invert', 'action', ...(inputs[action ?? ''] ?? [])]
  return Object.fromEntries(Object.entries(stored).filter(([key]) =>
    !own.includes(key) && (stored.type === 'logical' || options.includes(key))))
}
