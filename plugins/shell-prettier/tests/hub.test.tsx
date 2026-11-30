import { expect, test } from 'claude-code/testing'

const HUB_PANE = {
  plugin: 'shell-center',
  component: 'Pane',
  requestId: 'shell-center',
  props: { title: 'Shell center', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

for (const [name, shownId, sections, drawn] of [
  ['the command the hub shows', 't1', [], true],
  ['another command', 't2', [], false],
  ['a hub listing this plugin', 't1', ['shell-prettier'], true],
  ['a hub not listing this plugin', 't1', ['blast-radius'], false],
] as const) {
  test(`hub section ${drawn ? 'drawn' : 'left out'} for ${name}`, async ($, on) => {
    on('state.get', (_, e) => {
      if (e.plugin === 'shell-center' && e.key === 'sections') return { value: { value: sections, version: 1 } }
      if (e.plugin === 'shell-center') return { value: { value: [{ id: shownId, command: 'a; rm -rf b' }], version: 1 } }
      return { value: { value: [{ id: 't1', command: 'a; rm -rf b' }], version: 1 } }
    })
    // stands for shell-center's frame
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)
      return <Text>hub frame</Text>
    })
    const ui = await $.ui.mount({ ...HUB_PANE, surface: 'terminal' })
    expect((await ui.find({ type: 'Text', text: /hub frame/ }))?.text).toBe('hub frame')
    const title = await ui.find({ type: 'Text', text: /^shell-prettier$/ })
    if (drawn) {
      expect(title?.text).toBe('shell-prettier')
      expect((await ui.find({ type: 'Text', text: /rm -rf b/ }))?.text).toContain(';')
    } else expect(title).toBeUndefined()
    await ui.unmount()
  })
}

for (const [name, hub, sections] of [
  ['shell-center runs', true, []],
  ['shell-center runs and lists it', true, ['shell-prettier']],
  ['shell-center does not run', false, []],
  ['shell-center runs without listing it', true, ['blast-radius']],
] as const) {
  const own = !hub || (sections.length > 0 && !(sections as readonly string[]).includes('shell-prettier'))
  test(`${own ? 'its own pane' : 'no pane of its own'} when ${name}`, async ($, on) => {
    const opens: string[] = []
    on('state.get', (_, e, next) =>
      e.plugin !== 'shell-center' ? next(e) : { value: { value: e.key === 'sections' ? sections : hub, version: 1 } },
    )
    on('ui.open', (_, e) => {
      opens.push(e.id)
      return { value: { isPlaced: true } }
    })
    on('ui.close', () => ({ value: undefined }))
    on('tool.check', () => ({ decision: 'ask' }))
    on('tool.call', () => ({ result: {} }))
    await $.tool.call({ tool: 'Bash', command: 'a; b' })
    expect(opens).toEqual(own ? ['shell-prettier'] : [])
  })
}
