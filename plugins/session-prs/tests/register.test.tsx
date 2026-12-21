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

type Gh = { exitCode: number; stdout: string; stderr: string }
const OK: Gh = { exitCode: 0, stdout: view('SUCCESS'), stderr: '' }

function world(on: On, stdout: string, gh: Gh = OK) {
  mock.clock(on, { now: 1_000 })
  const argvs: (readonly string[])[] = []
  on('tool.call', () => ({ result: { stdout, stderr: '', interrupted: false } }))
  on('process.run', (_, e) => {
    argvs.push(e.argv)

    return {
      value: {
        ...gh,
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })
  on('ui.status', () => ({ value: undefined }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  return { argvs }
}

test('a PR URL in Bash output is recorded and its status read through gh', async ($, on) => {
  const w = world(on, `created ${URL}\n`)

  await $.tool.call({ tool: 'Bash', command: 'git-ops.sh create-pr "x"' })
  await settle()

  expect(w.argvs.length).toBeGreaterThan(0)
  expect(w.argvs[0]?.slice(0, 3)).toEqual(['gh', 'pr', 'view'])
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

const PANE = { plugin: 'session-prs', surface: 'terminal', component: 'Pane', requestId: 'session-prs' } as const
const BAND = { plugin: 'session-prs', surface: 'terminal', component: 'AbovePrompt' } as const

test('a PR that gh cannot resolve (404) is dropped, not shown', async ($, on) => {
  world(on, `see ${URL}\n`, {
    exitCode: 1,
    stdout: '',
    stderr: 'GraphQL: Could not resolve to a PullRequest with the number of 42. (repository.pullRequest)',
  })

  await $.tool.call({ tool: 'Bash', command: 'cat test' })
  await settle()

  const ui = await $.ui.mount({ ...BAND, props: {} })
  expect(await ui.find({ type: 'Link' })).toBeUndefined()
  await ui.unmount()
})

test('a PR that gh answers on is shown', async ($, on) => {
  world(on, `created ${URL}\n`)

  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const ui = await $.ui.mount({ ...BAND, props: {} })
  expect(await ui.find({ type: 'Link' })).toBeDefined()
  await ui.unmount()
})

test('an auth or network error is not "gone": the PR stays', async ($, on) => {
  world(on, `created ${URL}\n`, {
    exitCode: 1,
    stdout: '',
    stderr: 'HTTP 403: Resource protected by organization SAML enforcement',
  })

  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const ui = await $.ui.mount({ ...BAND, props: {} })
  expect(await ui.find({ type: 'Link' })).toBeDefined()
  await ui.unmount()
})

test('a band that fits shows org/repo#number as a link', async ($, on) => {
  world(on, `created ${URL}\n`)
  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const ui = await $.ui.mount({ ...BAND, props: { bodyColumns: 120 } })
  expect(await ui.find({ type: 'Link', text: /acme\/widgets#42/ })).toBeDefined()
  await ui.unmount()
})

test('a band too narrow for the names scrolls, with a hover row of short links', async ($, on) => {
  world(on, `created ${URL}\n`)
  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const ui = await $.ui.mount({ ...BAND, props: { bodyColumns: 30 } })
  // the long names scroll as plain text, so none is a link now
  expect(await ui.find({ type: 'Link', text: /acme\/widgets#42/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: 'acme/widgets' })).toBeDefined()
  // the row drawn over it while the pointer is on it
  expect(await ui.find({ type: 'Link', text: /#42 ✓ $/ })).toBeDefined()
  await ui.unmount()
})

test('Hide removes the band and the pane button brings it back', async ($, on) => {
  world(on, `created ${URL}\n`)
  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const band = await $.ui.mount({ ...BAND, props: {} })
  expect(await band.find({ type: 'Link' })).toBeDefined()
  await band.press({ key: 'hide' })
  await band.unmount()

  const hidden = await $.ui.mount({ ...BAND, props: {} })
  expect(await hidden.find({ type: 'Link' })).toBeUndefined()
  await hidden.unmount()

  const pane = await $.ui.mount({ ...PANE, props: {} })
  await pane.press({ key: 'toggle-band' })
  await pane.unmount()

  const shown = await $.ui.mount({ ...BAND, props: {} })
  expect(await shown.find({ type: 'Link' })).toBeDefined()
  await shown.unmount()
})

const merged: Gh = {
  exitCode: 0,
  stdout: JSON.stringify({
    title: 'Add widgets',
    state: 'MERGED',
    isDraft: false,
    reviewDecision: 'APPROVED',
    mergeable: 'UNKNOWN',
    statusCheckRollup: [{ conclusion: 'SUCCESS' }],
  }),
  stderr: '',
}

test('a merged PR is not in the band, but stays in the pane', async ($, on) => {
  world(on, `created ${URL}\n`, merged)
  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const band = await $.ui.mount({ ...BAND, props: {} })
  expect(await band.find({ type: 'Link' })).toBeUndefined()
  await band.unmount()

  const pane = await $.ui.mount({ ...PANE, props: {} })
  expect(await pane.find({ type: 'Text', text: /acme\/widgets#42/ })).toBeDefined()
  await pane.unmount()
})

test('a draft PR is shown in the band', async ($, on) => {
  const draft: Gh = { ...OK, stdout: JSON.stringify({ ...JSON.parse(OK.stdout), isDraft: true }) }
  world(on, `created ${URL}\n`, draft)
  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const band = await $.ui.mount({ ...BAND, props: { bodyColumns: 120 } })
  expect(await band.find({ type: 'Link', text: /acme\/widgets#42 draft/ })).toBeDefined()
  await band.unmount()
})

test('the All button opens the pane', async ($, on) => {
  world(on, `created ${URL}\n`)
  let opened = 0
  on('ui.open', () => {
    opened += 1
    return { value: undefined }
  })
  await $.tool.call({ tool: 'Bash', command: 'create-pr' })
  await settle()

  const band = await $.ui.mount({ ...BAND, props: {} })
  await band.press({ key: 'all' })
  await settle()
  expect(opened).toBe(1)
  await band.unmount()
})
