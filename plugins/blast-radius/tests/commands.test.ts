import { expect, test } from 'claude-code/testing'

const slash = (args: string) => ({ command: 'blast-radius', args, origin: 'person', presentation: 'terminal' }) as never

function stubs($: Parameters<Parameters<typeof test>[1]>[0], on: Parameters<Parameters<typeof test>[1]>[1]) {
  on('settings.read', () => ({
    value: { pluginConfigs: { 'blast-radius': { options: { rules: ['k'], 'k.match': '^kubectl delete (.+)$', 'k.preview': 'kubectl delete $1 --dry-run=server' } } } },
  }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.close', () => ({ value: undefined }))
}

test('/blast-radius doctor lists rules and state', async ($, on) => {
  stubs($, on)
  const { text } = await $.command.run(slash('doctor'))
  expect(text).toContain('auto-open: true')
  expect(text).toContain('k: match=/^kubectl delete (.+)$/')
  expect(text).toContain('last report: none')
})

test('/blast-radius reload clears state and re-reads rules', async ($, on) => {
  stubs($, on)
  const { text } = await $.command.run(slash('reload'))
  expect(text).toContain('settings re-read (1 rule)')
})

test('unknown argument lists the subcommands', async ($) => {
  const { text } = await $.command.run(slash('nope'))
  expect(text).toContain('[on|off|doctor|reload]')
})
