import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { push } from 'notivue'
import { i18n } from '@/locales'
import Editor from './Editor.vue'
import JsonEdit from './JsonEdit.vue'

vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

const open = async (source: object, lockType = false) => {
  const wrapper = mount(JsonEdit, {
    props: { source: () => source, lockType },
    global: { plugins: [createVuetify({ components, directives }), i18n] },
  })
  await wrapper.find('button').trigger('click')
  const editor = wrapper.findComponent(Editor)
  return { wrapper, editor, save: (text: string) => editor.vm.$emit('save', text) }
}

describe('JsonEdit', () => {
  beforeEach(() => vi.mocked(push.error).mockClear())

  it('leaves the identity of the row out, and keeps it', async () => {
    const { wrapper, editor, save } = await open({ id: 7, stamp: 'x', type: 'direct', tag: 'a' }, true)
    expect(JSON.parse(editor.props('data'))).toEqual({ type: 'direct', tag: 'a' })
    save('{"id": 1, "type": "direct", "tag": "b", "netns": "n"}')
    expect(wrapper.emitted('apply')).toEqual([[{ id: 7, stamp: 'x', type: 'direct', tag: 'b', netns: 'n' }]])
  })

  it.each(['{', '[]', 'null', '1'])('refuses %j', async text => {
    const { wrapper, save } = await open({ type: 'direct' })
    save(text)
    expect(wrapper.emitted('apply')).toBeUndefined()
    expect(push.error).toHaveBeenCalledOnce()
  })

  it('refuses another type only where it is locked', async () => {
    const locked = await open({ type: 'direct' }, true)
    locked.save('{"type": "block"}')
    expect(locked.wrapper.emitted('apply')).toBeUndefined()
    const free = await open({ type: 'logical' })
    free.save('{"domain": ["a"]}')
    expect(free.wrapper.emitted('apply')).toHaveLength(1)
  })
})
