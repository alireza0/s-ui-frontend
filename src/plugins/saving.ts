import { ref } from 'vue'

// Keeps a form from being sent twice. A save may take as long as the core needs
// to download a rule-set, and a second click on the button would store the same
// rule again. `saving` is for the button, `once` runs a save unless one is
// under way.
export function useSaving() {
  const saving = ref(false)
  const once = async (send: () => Promise<boolean>): Promise<boolean> => {
    if (saving.value) return false
    saving.value = true
    try {
      return await send()
    } finally {
      saving.value = false
    }
  }
  return { saving, once }
}
