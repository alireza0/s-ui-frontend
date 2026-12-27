// An entry of the options menu of a form.
export interface FormOption {
  label: string
  on: boolean
  set: (on: boolean) => void
}

// An optional field shows while its key is there. Switching it on puts `initial`
// in; switching it off takes the key out, and with it those of the fields that
// only have a meaning next to it.
export function fieldOption(target: object, label: string, key: string, initial: unknown, dependents: string[] = []): FormOption {
  const fields = target as Record<string, unknown>
  return {
    label,
    on: [key, ...dependents].some(k => fields[k] != undefined),
    set: (on) => {
      if (on) fields[key] = initial
      else [key, ...dependents].forEach(k => { delete fields[k] })
    },
  }
}
