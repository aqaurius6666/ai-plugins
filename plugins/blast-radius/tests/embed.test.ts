import { expect, test } from 'claude-code/testing'

// With shell-center running, its Shell center pane shows the report:
// this plugin then opens no pane of its own, and the line points there.
for (const [name, hub, sections] of [
  ['shell-center shows the report', true, []],
  ['shell-center does not run', false, []],
  ['shell-center runs without listing this plugin', true, ['shell-prettier']],
] as const) {
  const embeds = hub && sections.length === 0
  test(`${embeds ? 'no pane of its own' : 'its own pane'} when ${name}`, async ($, on) => {
    const opens: string[] = []
    const notices: (string | undefined)[] = []
    let settled!: () => void
    const twoLines = new Promise<void>(r => (settled = r))
    on('state.get', (_, e, next) => {
      if (e.plugin !== 'shell-center') return next(e)
      if (e.key === 'active') return { value: { value: hub, version: 1 } }
      if (e.key === 'sections') return { value: { value: sections, version: 1 } }
      return next(e)
    })
    on('ui.panes', () => ({ value: [] }))
    on('tool.check', () => ({ decision: 'ask' }))
    on('ui.open', (_, e) => {
      opens.push(e.id)
      return { value: { isPlaced: true } }
    })
    on('ui.notice', (_, e) => {
      if (notices.push(e.text) === 2) settled()
      return { value: undefined }
    })
    on('settings.read', () => ({
      value: { pluginConfigs: { 'blast-radius': { options: { rules: ['l'], 'l.match': '^rm (.+)$', 'l.preview': 'ls $1' } } } },
    }))
    on('session.cwd', () => ({ value: '/work' }))
    on('env.get', () => ({ value: '/home/u' }))
    on('fs.stat', () => ({ deny: 'ENOENT' }))
    on('fs.list', () => ({ value: [] }))
    on('process.run', () => ({ value: { exitCode: 0, stdout: 'gone.txt', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))

    await $.tool.check({ tool: 'Bash', input: { command: 'rm gone.txt' }, tool_use_id: 't1' })
    await twoLines

    expect(opens).toEqual(embeds ? [] : ['blast-radius'])
    const last = notices.at(-1) ?? ''
    expect(last).toContain(embeds ? 'in the Shell center pane' : 'in the Blast radius pane')
    expect(last).not.toContain('/blast-radius')
  })
}
