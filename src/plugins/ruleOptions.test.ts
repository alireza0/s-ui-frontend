import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import RuleModal from '@/layouts/modals/Rule.vue'
import DnsRuleModal from '@/layouts/modals/DnsRule.vue'

vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

type Rule = Record<string, unknown>
type Vm = { ruleData: Rule & { rules: Rule[] }, saveChanges: () => void }

// Opens a rule in its form, lets `change` edit it and gives what the form saves.
const edit = async (modal: typeof RuleModal | typeof DnsRuleModal, rule: Rule, change: (vm: Vm) => void = () => {}): Promise<Rule> => {
  setActivePinia(createPinia())
  const form = mount(modal as typeof RuleModal, {
    props: { visible: false, index: 0, data: JSON.stringify(rule) },
    global: { plugins: [createVuetify({ components, directives }), i18n] },
  })
  await form.setProps({ visible: true })
  const vm = form.vm as unknown as Vm
  change(vm)
  vm.saveChanges()
  return JSON.parse(JSON.stringify(form.emitted('save')![0][0]))
}

describe('the rule forms', () => {
  it.each([
    { domain: ['a'], action: 'resolve', server: 's', timeout: '3s', client_subnet: '1.2.3.0/24' },
    { domain: ['a'], action: 'route', outbound: 'o', override_port: 443, udp_connect: true, tls_fragment: true },
    { domain: ['a'], action: 'route-options', override_port: 443, network_strategy: 'fallback' },
    { domain: ['a'], action: 'bypass', outbound: 'o' },
    { type: 'default', domain: ['a'], action: 'reject' },
    { type: 'logical', mode: 'or', rules: [{ domain: ['a'] }], action: 'route', outbound: 'o', tls_spoof: 'x' },
  ])('keep what a route rule has beyond the inputs: %j', async rule => {
    expect(await edit(RuleModal, rule)).toEqual(rule)
  })

  it.each([
    { domain: ['a'], action: 'route', server: 's', timeout: '3s', disable_optimistic_cache: true },
    { type: 'default', domain: ['a'], action: 'reject' },
    { domain: ['a'], action: 'evaluate', server: 's', tag: 't' },
    { domain: ['a'], action: 'route', server: 's', rewrite_ttl: 0 },
    { domain: ['a'], action: 'predefined', answer: ['a. IN A 10.0.0.1'] },
    { domain: ['a'], action: 'predefined', rcode: 'NXDOMAIN', ns: ['a. IN NS b.'] },
    { type: 'logical', mode: 'and', rules: [{ domain: ['a'] }], action: 'route', server: 's', speculative: true },
  ])('keep what a DNS rule has beyond the inputs: %j', async rule => {
    expect(await edit(DnsRuleModal, rule)).toEqual(rule)
  })

  it('take a rule without an action for a route', async () => {
    expect(await edit(RuleModal, { domain: ['a'], outbound: 'o' })).toEqual({ domain: ['a'], action: 'route', outbound: 'o' })
    expect(await edit(DnsRuleModal, { domain: ['a'], server: 's' })).toEqual({ domain: ['a'], action: 'route', server: 's' })
  })

  it('drop the options of an action that was changed, and what was cleared', async () => {
    const rule = { domain: ['a'], action: 'route', outbound: 'o', override_port: 443, tls_fragment: true }
    expect(await edit(RuleModal, rule, vm => { vm.ruleData.action = 'reject' })).toEqual({ domain: ['a'], action: 'reject' })
    expect(await edit(RuleModal, rule, vm => { delete vm.ruleData.rules[0].domain })).toEqual({ action: 'route', outbound: 'o', override_port: 443, tls_fragment: true })
    const answer = { action: 'predefined', rcode: 'NOERROR', answer: ['a. IN A 10.0.0.1'] }
    expect(await edit(DnsRuleModal, answer, vm => { vm.ruleData.rcode = 'REFUSED' })).toEqual({ action: 'predefined', rcode: 'REFUSED' })
    expect(await edit(RuleModal, { action: 'sniff', timeout: '1s' }, vm => { vm.ruleData.timeout = '' })).toEqual({ action: 'sniff' })
  })

  it('drops a spoof method that has no spoof', async () => {
    const rule = { action: 'route', outbound: 'o', tls_spoof: 'x', tls_spoof_method: 'wrong-ack' }
    expect(await edit(RuleModal, rule, vm => { vm.ruleData.tls_spoof = '' })).toEqual({ action: 'route', outbound: 'o' })
  })

  it('save what the JSON editor changed', async () => {
    const applied = { domain: ['a'], query_dnssec: true, action: 'evaluate', server: 's', tag: 't' }
    const change = (vm: Vm) => (vm as unknown as { applyJson: (r: Rule) => void }).applyJson(applied)
    expect(await edit(DnsRuleModal, { domain: ['b'], action: 'reject' }, change)).toEqual(applied)
  })
})
