import { describe, expect, test } from 'claude-code/testing'

import { plain, sgrLines, shownLines } from '../hooks/ansi'
import { COLOR_ENV, optionsOf, plan, rulesOf } from '../hooks/rules'
import { segments } from '../hooks/parse'

const E = '\x1b'
const one = (line: string) => sgrLines([line])[0]!

describe('sgrLines', () => {
  test('plain text is one unstyled span', () => {
    expect(one('hello')).toEqual([{ text: 'hello', style: {} }])
  })

  test('basic colours become theme keys, reset ends them', () => {
    expect(one(`${E}[31mD${E}[0m file ${E}[1;32mA${E}[m`)).toEqual([
      { text: 'D', style: { color: 'error' } },
      { text: ' file ', style: {} },
      { text: 'A', style: { weight: 'bold', color: 'success' } },
    ])
  })

  test('bright, background and style codes', () => {
    expect(one(`${E}[93;44;2;4mx${E}[22;24;39;49my`)).toEqual([
      { text: 'x', style: { color: 'warning', backgroundColor: 'ide', dimColor: true, underline: true } },
      { text: 'y', style: {} },
    ])
  })

  test('256 colours and truecolor become hex, in ; and : forms', () => {
    expect(one(`${E}[38;5;196ma${E}[38;2;1;2;3mb${E}[38:2::16:32:48mc${E}[48;5;1;1md`).map(s => s.style)).toEqual([
      { color: '#ff0000' },
      { color: '#010203' },
      { color: '#102030' },
      { color: '#102030', backgroundColor: 'error', weight: 'bold' },
    ])
  })

  test('style carries over the line end', () => {
    expect(sgrLines([`${E}[35mone`, 'two', `${E}[0mthree`]).map(l => l[0]?.style)).toEqual([{ color: 'merged' }, { color: 'merged' }, {}])
  })

  test('other escapes and control characters are dropped, a tab kept', () => {
    expect(plain(`${E}]8;;https://x.test${E}\\link${E}]8;;${E}\\ ${E}[2K${E}(Ba\tb\x07c`)).toBe('link a\tbc')
  })

  test('a carriage return starts the line over, a trailing one (CRLF) does not', () => {
    expect(plain('10%\r50%\r100%')).toBe('100%')
    expect(plain('done\r')).toBe('done')
  })
})

test('shownLines drops blank lines but keeps their colour for the next one', () => {
  const kept = shownLines([`${E}[32m`, '', '  ', 'added', `${E}[0m`])
  expect(kept).toEqual([`${E}[32madded`])
  expect(sgrLines(kept)[0]).toEqual([{ text: 'added', style: { color: 'success' } }])
})

describe('<id>.color', () => {
  const rule = (color: unknown) =>
    rulesOf(optionsOf([{ pluginConfigs: { 'blast-radius': { options: { rules: ['g'], 'g.match': '^git clean (.+)$', 'g.preview': 'git clean -n $1', 'g.color': color } } } }]))

  test('true runs the preview with the colour env', () => {
    const { rules, errors, unknownKeys } = rule(true)
    expect(errors).toEqual([])
    expect(unknownKeys).toEqual([])
    expect(plan(rules[0]!, segments('git clean -fdx')[0]!)).toEqual({ rule: 'g', segment: 'git clean -fdx', argv: ['git', 'clean', '-n', '-fdx'], dir: '', env: COLOR_ENV })
  })

  test('absent or false: no env', () => {
    for (const c of [undefined, false]) expect(plan(rule(c).rules[0]!, segments('git clean -fdx')[0]!)).not.toHaveProperty('env')
  })

  test('not a boolean: a config error, the rule still runs without colour', () => {
    const { rules, errors } = rule('yes')
    expect(errors).toEqual(['g: "g.color" must be true or false'])
    expect(rules[0]!.color).toBe(false)
  })
})

test('the pane draws a coloured preview as coloured spans', async ($, on) => {
  const runs: { argv: readonly string[]; env?: Record<string, string> }[] = []
  let settled!: () => void
  const done = new Promise<void>(r => (settled = r))
  on('state.get', (_, e, next) => (e.plugin === 'shell-center' ? { value: { value: undefined, version: 0 } } : next(e)))
  on('ui.panes', () => ({ value: [] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.check', () => ({ decision: 'ask' }))
  // the second line comes once every dry-run is done
  let notices = 0
  on('ui.notice', () => {
    if (++notices === 2) settled()
    return { value: undefined }
  })
  on('settings.read', () => ({
    value: { pluginConfigs: { 'blast-radius': { options: { rules: ['d'], 'd.match': '^git reset --hard', 'd.preview': 'git diff --stat HEAD', 'd.color': true } } } },
  }))
  on('session.cwd', () => ({ value: '/work' }))
  on('env.get', () => ({ value: '/home/u' }))
  on('fs.stat', () => ({ deny: 'ENOENT' }))
  on('fs.list', () => ({ value: [] }))
  on('process.run', (_, e) => {
    runs.push({ argv: e.argv, env: e.init?.env })
    return { value: { exitCode: 0, stdout: ` a.ts | 3 ${E}[32m++${E}[m${E}[31m-${E}[m\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  await $.tool.check({ tool: 'Bash', input: { command: 'git reset --hard' }, tool_use_id: 't1' })
  await done

  expect(runs[0]?.env).toEqual(COLOR_ENV)
  const ui = await $.ui.mount({
    plugin: 'blast-radius',
    component: 'Pane',
    requestId: 'blast-radius',
    props: { title: 'Blast radius', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
    surface: 'terminal',
  })
  const line = await ui.find({ type: 'Text', text: /a\.ts/ })
  expect(line?.text).toBe('   a.ts | 3 ++-')
  expect(line?.text).not.toContain(E)
  expect((await ui.find({ type: 'Text', text: /^\+\+$/ }))?.props.color).toBe('success')
  expect((await ui.findAll({ type: 'Text', text: /^-$/ })).map(t => t.props.color)).toContain('error')
  await ui.unmount()
})
