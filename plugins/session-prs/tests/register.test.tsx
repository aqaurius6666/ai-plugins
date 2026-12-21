// claude plugin test: the mod as the engine loads it, the world beneath stubbed per test.
import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// The mod refreshes in the background (void refresh); let it finish before the test ends.
const settle = () => new Promise<void>(r => setTimeout(r, 25))

const URL = 'https://github.com/acme/widgets/pull/42'

const view = (checks: string) =>
  JSON.stringify({
    title: 'Add widgets',
    state: 'OPEN',
    isDraft: false,
    reviewDecision: 'APPROVED',
    mergeable: 'MERGEABLE',
    statusCheckRollup: [{ conclusion: checks }],
  })

function world(on: On, stdout: string, ghStdout = view('SUCCESS')) {
  mock.clock(on, { now: 1_000 })
  const argvs: (readonly string[])[] = []
  on('tool.call', () => ({ result: { stdout, stderr: '', interrupted: false } }))
  on('process.run', (_, e) => {
    argvs.push(e.argv)

    return {
      value: {
        exitCode: 0,
        stdout: ghStdout,
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })
  on('ui.status', () => ({ value: undefined }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  return { argvs }
}

test('a PR URL in Bash output is recorded and its status read through safe-gh', async ($, on) => {
  const w = world(on, `created ${URL}\n`)

  await $.tool.call({ tool: 'Bash', command: 'git-ops.sh create-pr "x"' })
  await settle()

  expect(w.argvs.length).toBeGreaterThan(0)
  expect(w.argvs[0]?.slice(0, 3)).toEqual(['safe-gh', 'pr', 'view'])
  expect(w.argvs[0]).toContain(URL)
})

test('output with no PR URL records nothing and runs no process', async ($, on) => {
  const w = world(on, 'nothing to see\n')

  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await settle()

  expect(w.argvs).toEqual([])
})

test('the same PR URL printed twice is read once', async ($, on) => {
  const w = world(on, `${URL}\n${URL}\n`)

  await $.tool.call({ tool: 'Bash', command: 'echo' })
  await settle()

  expect(w.argvs.length).toBe(1)
})
