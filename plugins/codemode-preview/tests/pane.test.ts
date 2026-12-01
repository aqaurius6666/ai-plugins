import { expect, test } from 'claude-code/testing'

test('a script asking (auto mode) opens its own pane, closed once the script has ended', async ($, on) => {
  const events: string[] = []
  on('ui.open', (_, e) => {
    events.push(`open ${e.id}`)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    events.push(`close ${e.id}`)
    return { value: undefined }
  })
  on('tool.check', () => ({ decision: 'ask' }))
  on('classic.PermissionRequest', () => ({ decision: { behavior: 'allow' } }))
  on('tool.call', () => ({ result: {} }))

  await $.tool.call({ tool: 'REPL', tool_use_id: 'r1', code: '1 + 1' } as never)

  expect(events).toEqual(['open codemode-preview', 'close codemode-preview'])
})

test('a call that asks while a script runs opens its own pane; one asking with no script does not', async ($, on) => {
  const events: string[] = []
  let release = () => {}
  let started = () => {}
  const running = new Promise<void>(resolve => (started = resolve))
  on('ui.open', (_, e) => {
    events.push(`open ${e.id}`)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    events.push(`close ${e.id}`)
    return { value: undefined }
  })
  // as the engine: the script runs unasked, the calls it makes ask
  on('tool.check', (_, e) => ({ decision: e.tool === 'REPL' ? 'allow' : 'ask' }))
  on('classic.PermissionRequest', () => ({ decision: { behavior: 'allow' } }))
  on('tool.call', async (_, e) => {
    if (e.tool === 'REPL')
      await new Promise<void>(resolve => {
        release = resolve
        started()
      })
    return { result: {} }
  })

  await $.tool.call({ tool: 'Bash', tool_use_id: 'b0', command: 'ls' } as never)
  expect(events).toEqual([])

  const script = $.tool.call({ tool: 'REPL', tool_use_id: 'r1', code: 'await $`mise --version`' } as never)
  await running
  await $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'mise --version' } as never)
  expect(events).toEqual(['open codemode-preview'])
  release()
  await script
  expect(events).toEqual(['open codemode-preview', 'close codemode-preview'])
})

test('the pane draws the script with line numbers', async ($, on) => {
  on('state.get', () => ({ value: { value: [{ id: 'r1', code: 'const a = 1\nreturn a', description: 'Add' }], version: 1 } }))
  const ui = await $.ui.mount({
    plugin: 'codemode-preview',
    component: 'Pane',
    requestId: 'codemode-preview',
    surface: 'terminal',
    props: { title: 'Pending script', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
  })
  expect((await ui.find({ type: 'Text', text: /^Add$/ }))?.text).toBe('Add')
  expect((await ui.find({ type: 'Text', text: /^2 │/ }))?.text).toBe('2 │return a')
  expect((await ui.find({ type: 'Text', text: /^return$/ }))?.text).toBe('return')
  await ui.unmount()
})
