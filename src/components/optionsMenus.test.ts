import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive, type Component } from 'vue'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import type { FormOption } from '@/plugins/formOptions'

vi.mock('@/plugins/httputil', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, msg: '', obj: [] })),
    post: vi.fn(async () => ({ success: true, msg: '', obj: {} })),
  },
}))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

const vuetify = createVuetify({ components, directives })
type Fields = Record<string, unknown>
const forms = import.meta.glob<{ default: Component }>(['./protocols/*.vue', './services/*.vue', './tls/*.vue', './OutJson.vue'])

const mountForm = async (path: string, model: Fields, props: Fields = {}, prop = 'data') => {
  setActivePinia(createPinia())
  const data = reactive(structuredClone(model))
  const { default: form } = await forms[path]()
  const wrapper = mount(form, { props: { [prop]: data, ...props }, global: { plugins: [vuetify, i18n] } })
  const options = () => {
    const vm = wrapper.vm as unknown as { menuOptions?: FormOption[], clientOptions?: FormOption[] }
    return (vm.menuOptions ?? vm.clientOptions)!
  }
  return { data, wrapper, options }
}
const inputs = (wrapper: { findAll: (s: string) => unknown[] }) => wrapper.findAll('input, textarea').length

const both = (path: string, model: Fields): [string, Fields, Fields][] =>
  ['in', 'out'].map(direction => [path, model, { direction }])
const outJson = (type: string, inbound: Fields = {}): [string, Fields, Fields, string] =>
  ['./OutJson.vue', { type, out_json: {}, ...inbound }, { type }, 'inData']

const cases: [string, Fields, Fields?, string?][] = [
  ...both('./protocols/AnyTls.vue', {}),
  ...both('./protocols/Hysteria.vue', {}),
  ...both('./protocols/Hysteria2.vue', {}),
  ...both('./protocols/Naive.vue', {}),
  ...both('./protocols/Shadowsocks.vue', { method: 'none' }),
  ['./protocols/Snell.vue', { version: 5 }, { direction: 'in' }],
  ['./protocols/Snell.vue', { version: 4 }, { direction: 'out' }],
  ['./protocols/Snell.vue', { version: 6 }, { direction: 'out' }],
  ...both('./protocols/Tuic.vue', {}),
  ['./protocols/Cloudflared.vue', { token: '' }],
  ['./protocols/Http.vue', {}],
  ['./protocols/OpenConnect.vue', { server: '' }],
  ['./protocols/OpenVpn.vue', { type: 'openvpn-client', mode: 'static_key' }],
  ['./protocols/OpenVpn.vue', { type: 'openvpn-server', mode: 'tls', users: [], ext: {} }],
  ['./protocols/Socks.vue', {}],
  ['./protocols/Tailscale.vue', {}],
  ['./protocols/Tun.vue', {}],
  ['./protocols/UrlTest.vue', {}, { tags: [] }],
  ['./protocols/Vless.vue', {}],
  ['./protocols/Vmess.vue', {}],
  ['./protocols/Warp.vue', { id: 0, ext: {} }],
  ['./protocols/Wireguard.vue', { private_key: '', listen_port: 0, ext: { keys: [] } }],
  ['./services/Api.vue', {}],
  ['./tls/OriginCa.vue', {}],
  ['./tls/OutTLS.vue', { type: 'vless', tls: { enabled: true } }, {}, 'outbound'],
  outJson('socks'), outJson('http'), outJson('shadowsocks'), outJson('vmess'), outJson('vless'), outJson('trojan'),
  outJson('tuic'), outJson('hysteria'), outJson('hysteria2'), outJson('hysteria2', { realm: {}, out_json: { realm: {} } }),
]

describe('options menus', () => {
  it.each(cases)('%s %j %j: each entry shows its field and takes it back out', async (path, model, props, prop) => {
    const { data, wrapper, options } = await mountForm(path, model, props, prop)
    const labels = options().map(o => o.label)
    expect(labels.length).toBeGreaterThan(0)
    expect(new Set(labels).size).toBe(labels.length)
    for (const label of labels) {
      const option = () => options().find(o => o.label === label)!
      expect(option().on, label).toBe(false)
      const before = inputs(wrapper)
      option().set(true)
      await flushPromises()
      expect(option().on, label).toBe(true)
      expect(inputs(wrapper), label).toBeGreaterThan(before)
      option().set(false)
      await flushPromises()
      expect(inputs(wrapper), label).toBe(before)
    }
    expect(JSON.parse(JSON.stringify(data))).toEqual(model)
  })

  it('offers no menu for a client side without options', async () => {
    const { options } = await mountForm(...outJson('mixed'))
    expect(options()).toEqual([])
  })

  it.each([
    [{ udp_over_stream: true, udp_relay_mode: 'native' }, true],
    [{ udp_over_stream: false, udp_relay_mode: 'native' }, false],
    [{ udp_over_stream: true }, false],
  ])('warns about the TUIC UDP conflict: %j', async (fields, warns) => {
    const text = i18n.global.t('types.tuic.udpConflict')
    const out = await mountForm('./protocols/Tuic.vue', fields, { direction: 'out' })
    const client = await mountForm(...outJson('tuic', { out_json: fields }))
    expect(out.wrapper.text().includes(text)).toBe(warns)
    expect(client.wrapper.text().includes(text)).toBe(warns)
  })
})
