import { expect, test } from 'claude-code/testing'

const plain = (s: string | null | undefined) => (s ?? '').replace(/\x1b\[[0-9;]*m/g, '')

const STATUS = {
  plugin: 'statusline',
  component: 'StatusLine',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 3, columns: 120 },
} as const

test('the status line draws two rows from the engine\'s own figures', async ($, on) => {
  const now = Date.parse('2026-12-13T10:00:00Z')
  on('clock.now', () => ({ value: now }))
  on('session.usage', () => ({
    value: {
      startedAt: now - 3_600_000,
      context: { window: 200_000, percent: 10 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 5, resetsAt: '2026-12-13T14:00:00Z' }],
    },
  }))
  on('session.cwd', () => ({ value: '/home/t/proj' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('agent.list', () => ({ value: [] }))
  on('vcs.detect', () => ({ vcs: 'git', root: '/', mainRoot: null, revision: null, branch: 'feat/x', defaultBranch: 'main', remote: null }))
  // the engine's own StatusLine: draws the text it is handed
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    // the real engine draws SGR itself; the test tree takes plain text only
    return <Text>{plain((e.props as { text: string | null }).text)}</Text>
  })

  const ui = await $.ui.mount({ ...STATUS, surface: 'terminal' })
  const text = plain((await ui.find({ type: 'Text' }))?.text)
  expect(text).toContain('proj [opus-5-5] ctx: 10% | 5h: 5% (4h00m)')
  expect(text).toContain('feat/x')
  await ui.unmount()
})
