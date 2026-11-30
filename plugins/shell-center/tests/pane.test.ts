import { expect, test } from 'claude-code/testing'

test('pane opens on ask and closes once the call is decided', async ($, on) => {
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
  on('tool.call', () => ({ result: {} }))

  await $.tool.call({ tool: 'Bash', command: 'rm -r build' })

  expect(events).toEqual(['open shell-center', 'close shell-center'])
})

test('no pane when the call does not ask', async ($, on) => {
  const events: string[] = []
  on('ui.open', () => {
    events.push('open')
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => ({ value: undefined }))
  on('tool.check', () => ({ decision: 'allow' }))
  on('tool.call', () => ({ result: {} }))

  await $.tool.call({ tool: 'Bash', command: 'ls' })

  expect(events).toEqual([])
})

test('session.start marks the hub active', async ($, on) => {
  on('command.register', () => ({ value: { command: 'shell-center' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const { text } = await $.command.run({ command: 'shell-center', args: 'doctor', origin: 'person', presentation: 'terminal' } as never)
  expect(text).toContain('active: true')
})
