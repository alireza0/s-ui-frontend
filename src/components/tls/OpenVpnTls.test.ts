import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as vuetifyComponents from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import OpenVpnTls from './OpenVpnTls.vue'

// Mounting the form must neither call the panel's API nor show a toast.
vi.mock('@/plugins/httputil', () => ({
  default: { get: vi.fn(async () => ({ success: true, msg: '', obj: [] })) },
}))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

const vuetify = createVuetify({ components: vuetifyComponents, directives })

type Endpoint = { type: string, tag: string, mode: string, tls?: Record<string, unknown> }

const mountForm = (endpoint: Endpoint) =>
  mount(OpenVpnTls, { props: { data: endpoint }, global: { plugins: [vuetify, i18n] } })

const policySelect = (form: ReturnType<typeof mountForm>) =>
  form.findAllComponents({ name: 'VSelect' }).find(s => s.props('label') == 'Verify Client Certificate')!

const server = { certificate: ['server'], key: ['key'] }

// Regression: showing the form was enough to write verify_client_certificate
// "none" into every server without a stated policy. sing-box takes the unset
// policy for "require", so the next save of any unrelated edit switched client
// authentication off on a server with a client CA or a pinned fingerprint.
describe('OpenVpnTls on a server without a stated client certificate policy', () => {
  it.each([
    ['a client CA', { client_certificate: ['client-ca'] }],
    ['a client CA path', { client_certificate_path: '/etc/openvpn/ca.crt' }],
    ['a peer fingerprint', { peer_fingerprint: ['aa:bb'] }],
  ])('does not touch a server with %s and shows that it requires certificates', (_name, trust) => {
    const tls = { ...server, ...trust }
    const endpoint = { type: 'openvpn-server', tag: 'vpn', mode: 'tls', tls: structuredClone(tls) }
    const form = mountForm(endpoint)

    expect(endpoint.tls).toEqual(tls)
    expect(policySelect(form).props('modelValue')).toBe('require')
  })

  it('shows the client CA the server is using', () => {
    const endpoint = { type: 'openvpn-server', tag: 'vpn', mode: 'tls',
      tls: { ...server, client_certificate: ['client-ca'] } }
    const form = mountForm(endpoint)

    expect(form.findAll('textarea').map(t => t.element.value)).toContain('client-ca')
  })

  it('still writes "none" into a server that has nothing to check certificates against', () => {
    const created: Endpoint = { type: 'openvpn-server', tag: 'vpn', mode: 'tls' }
    const stored: Endpoint = { type: 'openvpn-server', tag: 'vpn', mode: 'tls', tls: { ...server } }

    expect(policySelect(mountForm(created)).props('modelValue')).toBe('none')
    expect(created.tls).toEqual({ verify_client_certificate: 'none' })
    mountForm(stored)
    expect(stored.tls).toEqual({ ...server, verify_client_certificate: 'none' })
  })

  it('writes no policy into a client', () => {
    const endpoint: Endpoint = { type: 'openvpn-client', tag: 'vpn', mode: 'tls' }
    mountForm(endpoint)

    expect(endpoint.tls).toEqual({})
  })
})
