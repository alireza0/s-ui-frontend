import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Endpoint from './Endpoint.vue'

vi.mock('@/plugins/httputil', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, msg: '', obj: [] })),
    post: vi.fn(async () => ({ success: false, msg: 'refused', obj: null })),
  },
}))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

// Regression: saving an OpenVPN client with an empty TLS form deleted tls from
// the live endpoint while the TLS form was still mounted, and its next render
// threw "Cannot read properties of undefined (reading 'client_certificate')".
describe('saveChanges', () => {
  for (const type of ['openvpn-client', 'openconnect']) {
    it(`leaves the form's tls in place for ${type} and sends it pruned`, async () => {
      setActivePinia(createPinia())
      const errors: unknown[] = []
      const modal = mount(Endpoint, {
        attachTo: document.body,
        props: { modelValue: true, visible: false, id: 1, data: JSON.stringify({ id: 1, type, tag: 't-1', server: 'vpn.example', tls: { certificate_path: '' } }) },
        global: {
          plugins: [createVuetify({ components, directives }), i18n],
          config: { errorHandler: (e) => { errors.push(e) } },
        },
      })
      await modal.setProps({ visible: true })
      await flushPromises()

      const vm = modal.vm as unknown as { endpoint: { tls?: object, server?: string }, saveChanges: () => Promise<void> }
      await vm.saveChanges()
      await flushPromises()

      expect(errors).toEqual([])
      expect(vm.endpoint.tls).toBeDefined()
      const save = vi.mocked(HttpUtils.post).mock.calls.find(([path]) => path == 'api/save')
      expect(save).toBeDefined()
      const sent = JSON.parse((save![1] as { data: string }).data)
      expect(sent.tls).toBeUndefined()
      expect(sent.server).toBe('vpn.example')
      vi.mocked(HttpUtils.post).mockClear()
    })
  }
})
