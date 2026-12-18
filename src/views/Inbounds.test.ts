import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import Inbounds from './Inbounds.vue'

// All the page's requests go through get and post; none may leave the test.
vi.mock('@/plugins/httputil', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, msg: '', obj: {} })),
    post: vi.fn(async () => ({ success: true, msg: '', obj: {} })),
  },
}))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

// Regression: Clone saved the copy enabled. Which clients may use an inbound is
// recorded on the clients, so the copy has no users, and a mixed, socks or http
// inbound with no users asks nobody for a password. It has to be saved off.
describe('clone', () => {
  it('saves the copy of an enabled inbound disabled and with no clients', async () => {
    setActivePinia(createPinia())
    const original = { id: 1, type: 'mixed', tag: 'mixed-1', enable: true, listen: '::', listen_port: 1080, tls_id: 0 }
    Data().inbounds = [{ ...original, users: ['alice'] }] as never
    vi.mocked(HttpUtils.get).mockResolvedValue({ success: true, msg: '', obj: { inbounds: [original] } })

    const page = mount(Inbounds, { global: { plugins: [createVuetify({ components, directives }), i18n] } })
    await page.find(`[aria-label="${i18n.global.t('actions.clone')}"]`).trigger('click')
    await flushPromises()

    const saves = vi.mocked(HttpUtils.post).mock.calls.filter(([path]) => path == 'api/save')
    expect(saves).toHaveLength(1)
    const form = saves[0][1] as { object: string, action: string, data: string, initUsers?: string }
    expect(form).toMatchObject({ object: 'inbounds', action: 'new' })
    expect(form.initUsers).toBeUndefined()
    const clone = JSON.parse(form.data)
    expect(clone).toMatchObject({ id: 0, type: 'mixed', listen: '::', enable: false })
    expect(clone.tag).not.toBe(original.tag)
  })
})
