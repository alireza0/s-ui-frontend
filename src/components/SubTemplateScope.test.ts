import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createVuetify } from 'vuetify'
import * as vuetifyComponents from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import SubClashExt from './SubClashExt.vue'
import SubJsonExt from './SubJsonExt.vue'
import SubTemplateScope from './SubTemplateScope.vue'
import Editor from './Editor.vue'
import { parseGroupTemplates } from '@/plugins/subTemplateGroups'

const pushError = vi.fn()
vi.mock('notivue', () => ({ push: { error: (...args: unknown[]) => pushError(...args), success: vi.fn() } }))

const vuetify = createVuetify({ components: vuetifyComponents, directives })

describe('Per-group subscription template UI', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    pushError.mockClear()
    Data().clients = [
      { id: 1, name: 'alex', group: 'residential' },
      { id: 2, name: 'kaiyuan', group: 'aigarage' },
    ] as never
  })

  it('SubClashExt guards inherited groups, copies, edits, validates, and removes overrides', async () => {
    const settings = {
      subClashExt: 'mixed-port: 7890\n',
      subClashExtGroups: '',
      subClashNoDefGrp: 'true',
      subClashSprtAll: 'false',
      subClashUdp: 'true',
    }

    const wrapper = mount(SubClashExt, {
      props: { settings },
      global: { plugins: [vuetify, i18n] },
    })

    const scope = wrapper.findComponent(SubTemplateScope)
    expect(scope.props('groups')).toEqual(['aigarage', 'residential'])

    // Switching scope to a group without override shows inherited state and does not dirty settings.
    scope.vm.$emit('update:modelValue', 'residential')
    await nextTick()
    expect(settings.subClashExtGroups).toBe('')
    expect(wrapper.findComponent({ name: 'VAlert' }).exists()).toBe(true)

    // Copy from Default writes residential override while preserving default.
    scope.vm.$emit('copy-default')
    await nextTick()
    expect({ ...parseGroupTemplates(settings.subClashExtGroups).map }).toEqual({
      residential: 'mixed-port: 7890\n',
    })

    // Save edited YAML via Editor for residential only.
    const editor = wrapper.findComponent(Editor)
    editor.vm.$emit('save', 'mixed-port: 9999\n')
    await nextTick()
    expect(settings.subClashExt).toBe('mixed-port: 7890\n')
    expect({ ...parseGroupTemplates(settings.subClashExtGroups).map }).toEqual({
      residential: 'mixed-port: 9999\n',
    })

    // Invalid YAML (scalar, null, sequence, syntax error) are all rejected.
    for (const badYaml of ['not-a-mapping', 'null', '- a\n- b\n', 'mixed-port: [unclosed']) {
      pushError.mockClear()
      editor.vm.$emit('save', badYaml)
      await nextTick()
      expect(pushError, badYaml).toHaveBeenCalledTimes(1)
    }
    expect({ ...parseGroupTemplates(settings.subClashExtGroups).map }).toEqual({
      residential: 'mixed-port: 9999\n',
    })

    // Whitespace clearing via Editor removes the override.
    editor.vm.$emit('save', '   ')
    await nextTick()
    expect(settings.subClashExtGroups).toBe('')
    expect(settings.subClashExt).toBe('mixed-port: 7890\n')
  })

  it('SubJsonExt isolates group overrides and never overwrites target group on same-tick edit + switch', async () => {
    const initialA = JSON.stringify({ final: 'proxy' }, null, 2)
    const initialB = JSON.stringify({ final: 'direct' }, null, 2)
    const settings = {
      subJsonExt: JSON.stringify({ final: 'proxy' }, null, 2),
      subJsonExtGroups: JSON.stringify({ aigarage: initialA, residential: initialB }, null, 2),
    }

    const wrapper = mount(SubJsonExt, {
      props: { settings },
      global: { plugins: [vuetify, i18n] },
    })
    await nextTick()

    const scope = wrapper.findComponent(SubTemplateScope)
    scope.vm.$emit('update:modelValue', 'aigarage')
    await nextTick()

    // Same-tick edit on aigarage followed immediately by switching scope to residential.
    const vm = wrapper.vm as unknown as {
      subJsonExt: { final?: string }
      selectedGroup: string
    }
    vm.subJsonExt.final = 'direct'
    vm.selectedGroup = 'residential'
    await nextTick()
    await nextTick()

    const after = parseGroupTemplates(settings.subJsonExtGroups).map
    expect(JSON.parse(after.aigarage)).toEqual({ final: 'direct' })
    expect(JSON.parse(after.residential)).toEqual({ final: 'direct' })

    // Post-save settings prop replacement reloads the active group cleanly.
    const updatedSettings = {
      subJsonExt: JSON.stringify({ final: 'proxy' }, null, 2),
      subJsonExtGroups: JSON.stringify({
        aigarage: initialA,
        residential: JSON.stringify({ final: 'proxy' }, null, 2),
      }, null, 2),
    }
    await wrapper.setProps({ settings: updatedSettings })
    await nextTick()
    expect(vm.subJsonExt.final).toBe('proxy')

    // Invalid JSON array is rejected; empty string removes only residential.
    const editor = wrapper.findComponent(Editor)
    editor.vm.$emit('save', '[1, 2, 3]')
    await nextTick()
    expect(pushError).toHaveBeenCalledTimes(1)

    editor.vm.$emit('save', '')
    await nextTick()
    expect({ ...parseGroupTemplates(updatedSettings.subJsonExtGroups).map }).toEqual({
      aigarage: initialA,
    })
  })
})
