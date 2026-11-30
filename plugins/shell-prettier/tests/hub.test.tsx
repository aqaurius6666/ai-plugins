import { expect, test } from 'claude-code/testing'

const HUB_PANE = {
  plugin: 'shell-center',
  component: 'Pane',
  requestId: 'shell-center',
  props: { title: 'Shell center', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

for (const [name, shownId, drawn] of [['the command the hub shows', 't1', true], ['another command', 't2', false]] as const) {
  test(`hub section ${drawn ? 'drawn' : 'left out'} for ${name}`, async ($, on) => {
    on('state.get', (_, e) => {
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

for (const hub of [true, false]) {
  test(`${hub ? 'no pane of its own' : 'its own pane'} when shell-center ${hub ? 'runs' : 'does not run'}`, async ($, on) => {
    const opens: string[] = []
    on('state.get', (_, e, next) => (e.plugin === 'shell-center' ? { value: { value: hub, version: 1 } } : next(e)))
    on('ui.open', (_, e) => {
      opens.push(e.id)
      return { value: { isPlaced: true } }
    })
    on('ui.close', () => ({ value: undefined }))
    on('tool.check', () => ({ decision: 'ask' }))
    on('tool.call', () => ({ result: {} }))
    await $.tool.call({ tool: 'Bash', command: 'a; b' })
    expect(opens).toEqual(hub ? [] : ['shell-prettier'])
  })
}
