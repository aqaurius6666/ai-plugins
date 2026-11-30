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

test('sections are read from settings, the last source wins', async ($, on) => {
  on('command.register', () => ({ value: { command: 'shell-center' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('settings.read', (_, e) => ({
    value:
      e.source === 'user'
        ? { pluginConfigs: { 'shell-center': { options: { sections: ['blast-radius'] } } } }
        : e.source === 'project'
          ? { pluginConfigs: { 'shell-center@aqaurius6666': { options: { sections: ['shell-prettier@aqaurius6666', 'blast-radius'] } } } }
          : {},
  }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const { text } = await $.command.run({ command: 'shell-center', args: 'doctor', origin: 'person', presentation: 'terminal' } as never)
  expect(text).toContain('sections: shell-prettier, blast-radius (others open their own pane)')
})

test('sections that are not a list are reported and ignored', async ($, on) => {
  on('settings.read', () => ({ value: { pluginConfigs: { 'shell-center': { options: { sections: 'shell-prettier' } } } } }))
  const { text } = await $.command.run({ command: 'shell-center', args: 'reload', origin: 'person', presentation: 'terminal' } as never)
  expect(text).toContain('sections: all plugins')
  expect(text).toContain('not a list of plugin names')
})

test('session.start marks the hub active', async ($, on) => {
  on('command.register', () => ({ value: { command: 'shell-center' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const { text } = await $.command.run({ command: 'shell-center', args: 'doctor', origin: 'person', presentation: 'terminal' } as never)
  expect(text).toContain('active: true')
})
