import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import type { LoadedData } from '@/store/modules/data'
import Rules from './Rules.vue'

// All the page's requests go through get and post; none may leave the test.
vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

type Vm = { delRuleset: (tag: string) => Promise<void>, delRule: (row: unknown) => Promise<void> }

const open = async () => {
  setActivePinia(createPinia())
  vi.mocked(HttpUtils.post).mockReset()
  const config = { route: { final: 'a', rule_set: [{ type: 'local', tag: 'x' }, { type: 'local', tag: 'y' }] } }
  Data().setNewData({ time: 1, config, rules: [{ id: 3, stamp: 's', name: 'n', enable: true, rule: { action: 'sniff' } }] } as unknown as LoadedData)
  const page = mount(Rules, { global: { plugins: [createVuetify({ components, directives }), i18n] } })
  await flushPromises()
  return Object.assign(page.vm as unknown as Vm, { page })
}

describe('the rules page', () => {
  it('keeps what is edited while a rule-set is being deleted, and deletes one at a time', async () => {
    const page = await open()
    let answer: (msg: unknown) => void = () => {}
    vi.mocked(HttpUtils.post).mockImplementation(() => new Promise(resolve => { answer = resolve as never }) as never)
    const deleted = page.delRuleset('x')
    void page.delRuleset('y')
    const route = Data().config.route as unknown as Record<string, unknown>
    route.final = 'b'
    expect(HttpUtils.post).toHaveBeenCalledTimes(1)

    answer({ success: true, msg: '', obj: { time: 2, config: { route: { final: 'a', rule_set: [{ type: 'local', tag: 'y' }] } } } })
    await deleted
    expect(Data().config.route).toEqual({ final: 'b', rule_set: [{ type: 'local', tag: 'y' }] })
  })

  it('names the content of the rule it deletes', async () => {
    const page = await open()
    vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: {} } as never)
    await page.delRule(Data().rules[0])
    const form = vi.mocked(HttpUtils.post).mock.calls[0][1] as { data: string }
    expect(JSON.parse(form.data)).toEqual({ id: 3, stamp: 's' })
  })

  it('turns a rule off and leaves the rest of it as it is', async () => {
    const { page } = await open()
    vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: {} } as never)
    await page.find(`input[aria-label="${i18n.global.t('enable')}"]`).setValue(false)
    await flushPromises()
    const form = vi.mocked(HttpUtils.post).mock.calls[0][1] as { object: string, action: string, data: string }
    expect(form).toMatchObject({ object: 'rules', action: 'edit' })
    expect(JSON.parse(form.data)).toEqual({ id: 3, stamp: 's', name: 'n', enable: false, rule: { action: 'sniff' } })
  })
})
