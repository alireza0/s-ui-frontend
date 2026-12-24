import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import RulesetImport from './RulesetImport.vue'

type Vm = {
  importRawText: string
  importFormat: 'source' | 'binary'
  importPreview: { tag: string; url: string; format: 'source' | 'binary'; exists: boolean }[]
  parseImport: () => void
  save: () => void
}

function mountModal() {
  return mount(RulesetImport, {
    props: {
      visible: true,
      outTags: ['direct', 'proxy'],
      rsTags: [],
    },
    global: {
      plugins: [createVuetify({ components, directives }), i18n],
    },
  })
}

describe('RulesetImport', () => {
  it('detects binary for .srs and source for .json, case-insensitively and ignoring query/hash', () => {
    const modal = mountModal()
    const vm = modal.vm as unknown as Vm

    vm.importRawText = [
      'https://example.com/geoip-telegram.srs',
      'https://example.com/geosite-youtube.json',
      'https://example.com/RULES.SRS?raw=1#section',
      'https://example.com/Custom.Json?token=abc#hash',
    ].join('\n')

    vm.parseImport()

    expect(vm.importPreview).toEqual([
      { tag: 'geoip-telegram', url: 'https://example.com/geoip-telegram.srs', format: 'binary', exists: false },
      { tag: 'geosite-youtube', url: 'https://example.com/geosite-youtube.json', format: 'source', exists: false },
      { tag: 'RULES', url: 'https://example.com/RULES.SRS?raw=1#section', format: 'binary', exists: false },
      { tag: 'Custom', url: 'https://example.com/Custom.Json?token=abc#hash', format: 'source', exists: false },
    ])
  })

  it('falls back to selected importFormat for unknown or missing extensions', () => {
    const modal = mountModal()
    const vm = modal.vm as unknown as Vm

    vm.importRawText = [
      'https://example.com/list.txt',
      'https://example.com/no-extension?format=json',
    ].join('\n')

    vm.parseImport()
    expect(vm.importPreview.map(i => i.format)).toEqual(['binary', 'binary'])

    vm.importFormat = 'source'
    vm.parseImport()
    expect(vm.importPreview.map(i => i.format)).toEqual(['source', 'source'])
  })

  it('emits rulesets with detected formats on save', () => {
    const modal = mountModal()
    const vm = modal.vm as unknown as Vm

    vm.importRawText = [
      'https://example.com/a.srs',
      'https://example.com/b.json',
    ].join('\n')

    vm.parseImport()
    vm.save()

    const emitted = modal.emitted('save')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toEqual([
      { type: 'remote', tag: 'a', format: 'binary', url: 'https://example.com/a.srs', update_interval: '1d' },
      { type: 'remote', tag: 'b', format: 'source', url: 'https://example.com/b.json', update_interval: '1d' },
    ])
  })
})
