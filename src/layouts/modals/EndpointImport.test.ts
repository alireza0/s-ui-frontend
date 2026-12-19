import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import EndpointImport from './EndpointImport.vue'

vi.mock('@/plugins/httputil', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, msg: '', obj: ['derived-public-key'] })),
    post: vi.fn(async () => ({ success: true, msg: '', obj: {} })),
  },
}))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

type Vm = { rawText: string, items: { endpoint: Record<string, unknown> }[], parse: () => void, save: () => Promise<void> }

describe('EndpointImport', () => {
  it('saves a WireGuard import under a free tag with its public key filled in', async () => {
    setActivePinia(createPinia())
    Data().endpoints = [{ id: 1, type: 'wireguard', tag: 'wireguard' }] as never
    Data().outbounds = [{ id: 1, type: 'direct', tag: 'wireguard-2' }] as never
    const modal = mount(EndpointImport, {
      props: { visible: true },
      global: { plugins: [createVuetify({ components, directives }), i18n] },
    })
    const vm = modal.vm as unknown as Vm
    vm.rawText = '[Interface]\nPrivateKey = priv\nAddress = 10.0.0.2\n[Peer]\nPublicKey = pub\nEndpoint = h:51820\n'
    vm.parse()
    expect(vm.items).toHaveLength(1)
    expect(vm.items[0].endpoint.tag).toBe('wireguard-3')

    await vm.save()
    await flushPromises()

    const save = vi.mocked(HttpUtils.post).mock.calls.find(([path]) => path == 'api/save')
    const form = save![1] as { object: string, action: string, data: string }
    expect(form).toMatchObject({ object: 'endpoints', action: 'new' })
    expect(JSON.parse(form.data)).toMatchObject({
      type: 'wireguard', tag: 'wireguard-3', address: ['10.0.0.2/32'],
      ext: { public_key: 'derived-public-key', keys: [] },
    })
    expect(vm.items).toHaveLength(0)
    expect(modal.emitted('close')).toBeTruthy()
  })
})
