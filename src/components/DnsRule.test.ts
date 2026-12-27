import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import type { dnsRule } from '@/types/dns'
import DnsRule from './DnsRule.vue'

const mountForm = (rule: Record<string, unknown>) => {
  const data = reactive(rule)
  const wrapper = mount(DnsRule, {
    props: { rule: data as unknown as dnsRule },
    global: { plugins: [createVuetify({ components, directives }), i18n] },
  })
  const field = (key: string) => wrapper.findAllComponents({ name: 'VCombobox' })
    .concat(wrapper.findAllComponents({ name: 'VSelect' }))
    .find(c => c.props('label') === i18n.global.t(key))
  return { data, field }
}

describe('DNS rule conditions', () => {
  it('shows a single query type and stores names in upper case and numbers as numbers', () => {
    const { data, field } = mountForm({ query_type: 'AAAA' })
    const types = field('dns.rule.queryType')!
    expect(types.props('modelValue')).toEqual(['AAAA'])
    types.vm.$emit('update:modelValue', ['AAAA', 'https', '65280', ' '])
    expect(data.query_type).toEqual(['AAAA', 'HTTPS', 65280])
  })

  it('shows a single network', () => {
    expect(mountForm({ network: 'udp' }).field('network')!.props('modelValue')).toEqual(['udp'])
  })

  it('leaves the conditions out until they are switched on', () => {
    const { field } = mountForm({})
    expect(field('dns.rule.queryType')).toBeUndefined()
    expect(field('network')).toBeUndefined()
    expect(field('rule.clashMode')).toBeUndefined()
  })
})
