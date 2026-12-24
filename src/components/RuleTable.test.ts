import { beforeEach, describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import Sortable from 'sortablejs'
import { defineComponent, h } from 'vue'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import { useSaving } from '@/plugins/saving'
import Data from '@/store/modules/data'
import type { LoadedData } from '@/store/modules/data'
import { actionKeys } from '@/types/rules'
import RuleTable from './RuleTable.vue'

// All requests go through get and post; none may leave the test.
vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

const row = (id: number) => ({ id, stamp: 's' + id, name: 'r' + id, enable: true, rule: { action: 'route', outbound: 'o' + id, port: [id] } })

const open = () => {
  Data().setNewData({ time: 1, rules: [row(1), row(2), row(3)] } as unknown as LoadedData)
  const Page = defineComponent(() => {
    const { saving, once } = useSaving()
    return () => h(RuleTable, { object: 'rules', rows: Data().rules, actionKeys, saving: saving.value, once })
  })
  return mount(Page, { global: { plugins: [createVuetify({ components, directives }), i18n] }, attachTo: document.body })
}
type Page = ReturnType<typeof open>

const names = (page: Page) => page.findAll('tbody tr .rule-name').map(td => td.text().slice(0, 2))
const button = (page: Page, label: string, index: number) => page.findAll(`button[aria-label="${i18n.global.t(label)}"]`)[index]
const sent = () => {
  const form = vi.mocked(HttpUtils.post).mock.calls[0][1] as { object: string, action: string, data: string }
  return { object: form.object, action: form.action, data: JSON.parse(form.data) }
}

describe('the rule table', () => {
  let answer: (msg: unknown) => void
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
    vi.mocked(HttpUtils.post).mockReset()
    vi.mocked(HttpUtils.post).mockImplementation(() => new Promise(resolve => { answer = resolve as never }) as never)
    vi.mocked(HttpUtils.get).mockResolvedValue({ success: true, msg: '', obj: { rules: [row(1), row(2), row(3)] } } as never)
  })

  it('turns a rule off and leaves the rest of it as it is', async () => {
    const page = open()
    await page.findAll(`input[aria-label="${i18n.global.t('enable')}"]`)[1].setValue(false)
    expect(sent()).toEqual({ object: 'rules', action: 'edit', data: { ...row(2), enable: false } })
  })

  it('names the content of the rule it deletes', async () => {
    const page = open()
    await button(page, 'actions.del', 1).trigger('click')
    await flushPromises()
    const yes = [...document.querySelectorAll('button')].find(b => b.textContent?.trim() == i18n.global.t('yes'))
    yes?.click()
    await flushPromises()
    expect(sent()).toEqual({ object: 'rules', action: 'del', data: { id: 2, stamp: 's2' } })
  })

  it('shows a new order at once, and saves it with the one it was made from', async () => {
    const page = open()
    await button(page, 'actions.moveDown', 0).trigger('click')
    expect(names(page)).toEqual(['r2', 'r1', 'r3'])
    expect(sent()).toEqual({ object: 'rules', action: 'sort', data: { ids: [2, 1, 3], from: [1, 2, 3] } })
    answer({ success: true, msg: '', obj: { rules: [row(2), row(1), row(3)] } })
    await flushPromises()
    expect(names(page)).toEqual(['r2', 'r1', 'r3'])
  })

  it('goes back to the stored order when the new one is refused', async () => {
    const page = open()
    await button(page, 'actions.moveUp', 2).trigger('click')
    expect(names(page)).toEqual(['r1', 'r3', 'r2'])
    answer({ success: false, msg: 'changed', obj: null })
    await flushPromises()
    expect(names(page)).toEqual(['r1', 'r2', 'r3'])
  })

  // What Sortable does to the page during a drag, without the pointer.
  it('moves the row that was dragged, and is not changed by a poll meanwhile', async () => {
    const page = open()
    const body = page.find('tbody').element as HTMLElement
    const options = (Sortable.get(body) as Sortable).options as unknown as Record<string, (event: unknown) => void>
    const item = body.children[2]
    options.onChoose({ item })
    options.onStart({ item })
    body.insertBefore(item, body.children[0])
    Data().setNewData({ time: 2, rules: [row(1), row(2)] } as unknown as LoadedData)
    await flushPromises()
    options.onEnd({ item, from: body, oldDraggableIndex: 2, newDraggableIndex: 0 })
    await flushPromises()
    expect(names(page)).toEqual(['r3', 'r1', 'r2'])
    expect(sent().data).toEqual({ ids: [3, 1, 2], from: [1, 2, 3] })
  })

  it('saves nothing when a row is dropped where it was', async () => {
    const page = open()
    const body = page.find('tbody').element as HTMLElement
    const options = (Sortable.get(body) as Sortable).options as unknown as Record<string, (event: unknown) => void>
    const item = body.children[1]
    options.onChoose({ item })
    options.onStart({ item })
    options.onEnd({ item, from: body, oldDraggableIndex: 1, newDraggableIndex: 1 })
    Data().setNewData({ time: 2, rules: [row(1)] } as unknown as LoadedData)
    await flushPromises()
    expect(HttpUtils.post).not.toHaveBeenCalled()
    expect(names(page)).toEqual(['r1'])
  })
})
