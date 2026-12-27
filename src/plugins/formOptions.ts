// An entry of the options menu of a form.
export interface FormOption {
  label: string
  on: boolean
  set: (on: boolean) => void
}

// Whether an optional field shows: its key is there, whatever the value. A field
// that was switched on and is still empty holds undefined, which keeps it on
// the screen and out of the saved config.
export function shown(target: object, ...keys: string[]): boolean {
  return keys.some(key => key in target)
}

// Switching an optional field on puts `initial` in; switching it off takes the
// key out, and with it those of the fields that only have a meaning next to it.
export function fieldOption(target: object, label: string, key: string, initial?: unknown, dependents: string[] = []): FormOption {
  const fields = target as Record<string, unknown>
  return {
    label,
    on: shown(target, key, ...dependents),
    set: (on) => {
      if (on) fields[key] = initial
      else [key, ...dependents].forEach(k => { delete fields[k] })
    },
  }
}
