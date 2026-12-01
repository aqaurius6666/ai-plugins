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

test('a Code Mode script asking for approval opens the pane and closes it once answered', async ($, on) => {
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

  await $.tool.call({ tool: 'REPL', code: 'await Bash({ command: "ls" })' } as never)

  expect(events).toEqual(['open shell-center', 'close shell-center'])
})


test('a script stays listed until it ends, its own calls come and go above it', async ($, on) => {
  const events: string[] = []
  // each call runs until the test ends it
  const gates = new Map<string, () => void>()
  const started = new Map<string, () => void>()
  const running = (id: string) => new Promise<void>(resolve => started.set(id, resolve))
  on('ui.open', (_, e) => {
    events.push(`open ${e.id}`)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    events.push(`close ${e.id}`)
    return { value: undefined }
  })
  on('tool.check', () => ({ decision: 'ask' }))
  // plays the person's yes to each ask
  on('classic.PermissionRequest', () => ({ decision: { behavior: 'allow' } }))
  on('tool.call', async (_, e) => {
    const id = e.tool_use_id ?? ''
    await new Promise<void>(resolve => {
      gates.set(id, resolve)
      started.get(id)?.()
    })
    return { result: {} }
  })
  const doctor = async () =>
    (await $.command.run({ command: 'shell-center', args: 'doctor', origin: 'person', presentation: 'terminal' } as never)).text ?? ''

  const r1 = running('r1')
  const script = $.tool.call({ tool: 'REPL', tool_use_id: 'r1', code: 'await Bash({ command: "ls" })' } as never)
  await r1
  // a Bash call while the script runs, as the script's own call would be
  const b1 = running('b1')
  const bash = $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command: 'ls' } as never)
  await b1
  const during = await doctor()
  gates.get('b1')!()
  await bash
  const after = await doctor()
  gates.get('r1')!()
  await script

  expect(during).toMatch(/r1 script: await Bash[^\n]*\n\s*b1 \$ ls/)
  expect(after).toContain('r1 script:')
  expect(after).not.toContain('b1')
  // the pane stays open for the script's whole run, then closes once
  expect(events).toEqual(['open shell-center', 'open shell-center', 'close shell-center'])
})
