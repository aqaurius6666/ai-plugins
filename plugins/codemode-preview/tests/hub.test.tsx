import { expect, test } from 'claude-code/testing'

const HUB_PANE = {
  plugin: 'shell-center',
  component: 'Pane',
  requestId: 'shell-center',
  props: { title: 'Shell center', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const SCRIPT = { id: 'r1', code: 'const out = await Bash({ command: "ls" })\nout', description: 'List files' }

for (const [name, hubPending, sections, drawn] of [
  ['the script the hub shows', [{ id: 'r1', command: SCRIPT.code, tool: 'REPL' }], [], true],
  ['a Bash call the running script made', [{ id: 'r1', command: SCRIPT.code, tool: 'REPL' }, { id: 'b1', command: 'ls', tool: 'Bash' }], [], true],
  ['a hub listing this plugin', [{ id: 'r1', command: SCRIPT.code, tool: 'REPL' }], ['codemode-preview'], true],
  ['a hub showing only a Bash command', [{ id: 'b1', command: 'ls', tool: 'Bash' }], [], false],
  ['a hub not listing this plugin', [{ id: 'r1', command: SCRIPT.code, tool: 'REPL' }], ['shell-prettier'], false],
] as const) {
  test(`hub section ${drawn ? 'drawn on top' : 'left out'} for ${name}`, async ($, on) => {
    on('state.get', (_, e) => {
      if (e.plugin === 'shell-center') return { value: { value: e.key === 'sections' ? sections : hubPending, version: 1 } }
      return { value: { value: [SCRIPT], version: 1 } }
    })
    // stands for the sections beneath (shell-prettier, blast-radius)
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)
      return <Text>section below</Text>
    })
    const ui = await $.ui.mount({ ...HUB_PANE, surface: 'terminal' })
    const order = (await ui.findAll({ type: 'Text', text: /^(codemode-preview|section below)$/ })).map(x => x.text)
    if (drawn) {
      expect(order).toEqual(['codemode-preview', 'section below'])
      expect((await ui.find({ type: 'Text', text: /^List files$/ }))?.text).toBe('List files')
      expect((await ui.find({ type: 'Text', text: /^Bash$/ }))?.text).toBe('Bash')
    } else expect(order).toEqual(['section below'])
    await ui.unmount()
  })
}

for (const [name, hub, sections] of [
  ['shell-center runs', true, []],
  ['shell-center runs and lists it', true, ['codemode-preview']],
  ['shell-center does not run', false, []],
  ['shell-center runs without listing it', true, ['shell-prettier']],
] as const) {
  const own = !hub || (sections.length > 0 && !(sections as readonly string[]).includes('codemode-preview'))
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
    on('classic.PermissionRequest', () => ({ decision: { behavior: 'allow' } }))
    on('tool.call', () => ({ result: {} }))
    await $.tool.call({ tool: 'REPL', tool_use_id: 'r1', code: 'await Bash({ command: "ls" })' } as never)
    expect(opens).toEqual(own ? ['codemode-preview'] : [])
  })
}
