import { expect, test } from 'claude-code/testing'

// shell-center's pane: this plugin draws the report as a section under the hub's frame.
const PANE = {
  plugin: 'shell-center',
  component: 'Pane',
  requestId: 'shell-center',
  props: { title: 'Shell center', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const REPORT = {
  id: 't1',
  command: 'rm -r build',
  rm: { state: 'done', line: '💥 rm -r: ⚠ 2 not in git · 2 files · 4 KB', items: [{ path: 'build', kind: 'dir', files: 2, bytes: 4096 }] },
  previews: [],
  errors: [],
}

for (const [name, pendingId, sections, shown] of [
  ['the command the pane shows', 't1', [], true],
  ['another command', 't2', [], false],
  ['a hub listing this plugin', 't1', ['blast-radius'], true],
  ['a hub not listing this plugin', 't1', ['shell-prettier'], false],
] as const) {
  test(`section ${shown ? 'drawn' : 'left out'} for ${name}`, async ($, on) => {
    on('state.get', (_, e) => {
      if (e.plugin === 'shell-center' && e.key === 'sections') return { value: { value: sections, version: 1 } }
      if (e.plugin === 'shell-center') return { value: { value: [{ id: pendingId, command: 'rm -r build' }], version: 1 } }
      if (e.key === 'report') return { value: { value: REPORT, version: 1 } }
      return { value: { value: undefined, version: 0 } }
    })
    // stands for shell-center's own drawing, beneath this plugin's hook
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)
      return <Text>hub frame</Text>
    })
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    expect((await ui.find({ type: 'Text', text: /hub frame/ }))?.text).toBe('hub frame')
    const title = await ui.find({ type: 'Text', text: /^blast-radius$/ })
    if (shown) {
      expect(title?.text).toBe('blast-radius')
      expect((await ui.find({ type: 'Text', text: /2 not in git/ }))?.text).toContain('💥')
    } else expect(title).toBeUndefined()
    await ui.unmount()
  })
}
