import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'shell-center',
  component: 'Pane',
  requestId: 'shell-center',
  props: { title: 'Shell center', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

test('the pane is the sections: the hub passes on and draws nothing itself', async ($, on) => {
  on('state.get', () => ({ value: { value: [{ id: 't1', command: 'rm -r build' }], version: 1 } }))
  // stands for a section plugin beneath the hub in the chain
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>section below</Text>
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /section below/ }))?.text).toBe('section below')
  expect(await ui.find({ type: 'Text', text: /rm -r build/ })).toBeUndefined()
  await ui.unmount()
})
