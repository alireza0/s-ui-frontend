import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import type { Endpoint } from '@/types/endpoints'
import Tailscale from './Tailscale.vue'

const vuetify = createVuetify({ components, directives })
const t = (key: string) => i18n.global.t('types.ts.' + key)

const mountForm = (options: Record<string, unknown>) => {
  const data = reactive<Record<string, unknown>>({ type: 'tailscale', ...options })
  const wrapper = mount(Tailscale, {
    props: { data: data as unknown as Endpoint },
    global: { plugins: [vuetify, i18n] },
  })
  const field = (name: string, label: string) =>
    wrapper.findAllComponents({ name }).find(c => c.props('label') === label)
  return { data, wrapper, field }
}

describe('Tailscale endpoint form', () => {
  it('offers advertise_exit_node without advertise_routes', () => {
    expect(mountForm({}).field('VSwitch', t('advExitNode'))).toBeUndefined()
    const { field } = mountForm({ advertise_exit_node: true })
    expect(field('VSwitch', t('advExitNode'))!.props('modelValue')).toBe(true)
    expect(field('VTextField', t('advRoutes') + ' ' + i18n.global.t('commaSeparated'))).toBeUndefined()
  })

  it.each([
    [{ advertise_exit_node: true, exit_node: 'node-a' }, true],
    [{ advertise_exit_node: true, exit_node: '' }, false],
    [{ advertise_exit_node: true }, false],
    [{ exit_node: 'node-a' }, false],
  ])('warns about the exit node conflict: %j', (options, warns) => {
    const { wrapper } = mountForm(options)
    expect(wrapper.text().includes(t('exitNodeConflict'))).toBe(warns)
  })

  it('stores a cleared listen port as 0 and a typed one as a number', async () => {
    const { data, field } = mountForm({ listen_port: 41641 })
    const input = field('VTextField', t('listenPort'))!.find('input')
    await input.setValue('')
    expect(data.listen_port).toBe(0)
    await input.setValue('5000')
    expect(data.listen_port).toBe(5000)
  })

  it.each([[true], [{ enabled: true }]])('edits ssh_server given as %j', (ssh_server) => {
    const { data, field } = mountForm({ ssh_server })
    field('VSwitch', 'SSH: ' + t('ssh.disable_sftp'))!.vm.$emit('update:modelValue', true)
    expect(data.ssh_server).toEqual({ enabled: true, disable_sftp: true })
  })

  it('hides the ssh restrictions when the server is off', () => {
    const { field } = mountForm({ ssh_server: false })
    expect(field('VSwitch', 'SSH: ' + t('ssh.disable_sftp'))).toBeUndefined()
  })
})
