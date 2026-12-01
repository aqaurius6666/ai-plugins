// codemode-preview: the Code Mode script (the REPL tool's `code`) running while a call asks,
// JavaScript highlighted with line numbers. With shell-center running it draws a section
// pinned at the top of the hub's pane, above the other sections; else a pane of its own.
// A script stays shown until it ends, so a Bash call it makes is drawn beneath it.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Pending } from '../types'
import { lines, wrapSpans } from './highlight'
import type { Kind } from './highlight'

const PANE = 'codemode-preview'
const WIDTH = 80
const COLOR: Record<Kind, { color?: string; weight?: 'bold'; dimColor?: boolean }> = {
  comment: { dimColor: true },
  string: { color: 'success' },
  number: { color: 'warning' },
  literal: { color: 'warning' },
  keyword: { color: 'suggestion', weight: 'bold' },
  call: { color: 'suggestion' },
  tool: { color: 'permission', weight: 'bold' },
  plain: {},
}

const pending = atom({ plugin: 'codemode-preview', key: 'pending' } as const, [] as Pending[])
// shell-center, when it runs, owns the one pane: this plugin then draws a section into it
const HUB = { plugin: 'shell-center', key: 'active' } as const
const HUB_PENDING = { plugin: 'shell-center', key: 'pending' } as const
const HUB_PANE = 'shell-center'
const HUB_SECTIONS = { plugin: 'shell-center', key: 'sections' } as const

// `sections` from shell-center's settings: empty means every plugin joins its pane
async function joinsHub($: EngineInterface) {
  const list = (await $.state.get(HUB_SECTIONS).catch(() => undefined))?.value
  return !Array.isArray(list) || list.length === 0 || list.includes('codemode-preview')
}

// shell-center runs and lists this plugin among its sections
async function inHub($: EngineInterface) {
  return (await $.state.get(HUB).catch(() => undefined))?.value === true && (await joinsHub($))
}

type Els = ReturnType<EngineInterface['ui']['resolve']>

// the description, then the code: a line-number gutter, each line wrapped to the pane
function scriptView({ Box, Text }: Pick<Els, 'Box' | 'Text'>, p: Pending, cols: number) {
  const rows = lines(p.code)
  const gutter = String(rows.length).length + 1

  return (
    <Box flexDirection="column">
      {p.description && <Text>{p.description}</Text>}
      {rows.flatMap((spans, n) =>
        wrapSpans(spans, cols - gutter - 1).map((row, i) => (
          <Text mono>
            <Text dimColor>{(i === 0 ? String(n + 1) : '').padStart(gutter - 1) + ' │'}</Text>
            {row.map(sp => (
              <Text {...COLOR[sp.kind]}>{sp.text}</Text>
            ))}
          </Text>
        )),
      )}
    </Box>
  )
}

export const register: Register = on => {
  // The engine runs a script without asking (outside auto mode): the calls it makes ask on
  // their own. So a script is listed from its start, and shown once something asks.
  // A hook on the REPL tool must spell its full name to hear the model's call.
  on('tool.call', { tool: 'REPL' }, async ($, e, next) => {
    const input = e as { code?: unknown; description?: unknown }
    const id = e.tool_use_id
    if (id && typeof input.code === 'string') {
      const code = input.code
      const description = typeof input.description === 'string' && input.description.trim() ? input.description.trim() : undefined
      await update($, pending, list => [...list.filter(p => p.id !== id), { id, code, description }]).catch(() => [])
    }
    try {
      return await next(e)
    } finally {
      const left = await update($, pending, list => list.filter(p => p.id !== id))
      if (left.length === 0) await $.ui.close({ id: PANE }).catch(() => {})
    }
  })

  // the script itself asks (auto mode), or a call it makes asks: without shell-center, open
  // this plugin's pane. With it, the hub opens its pane and this plugin draws on top of it.
  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision === 'ask' && (await read($, pending)).length > 0 && !(await inHub($)))
      void $.ui.open({ id: PANE, title: 'Pending script' })
    return verdict
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, pending)
    const cols = e.props.bodyColumns > 0 ? e.props.bodyColumns : WIDTH

    return (
      <Box flexDirection="column">
        {list.length === 0 && <Text dimColor>No script waiting.</Text>}
        {list.map(p => (
          <Box flexDirection="column" marginBottom={1}>
            {scriptView({ Box, Text }, p, cols)}
          </Box>
        ))}
      </Box>
    )
  })

  // shell-center's pane: the script the hub lists (its newest REPL entry), drawn BEFORE what
  // the plugins beneath answered, so it stays on top while sections for its own calls draw below
  on('ui.render', { component: 'Pane', plugin: '*', requestId: HUB_PANE }, async ($, e, next) => {
    const rest = await next(e)
    if (!(await joinsHub($))) return rest
    const { Box, Text } = $.ui.resolve(e)
    const [list, shown] = await Promise.all([read($, pending), $.state.get(HUB_PENDING).then(x => x.value ?? [], () => [])])
    const id = shown.filter(x => x.tool === 'REPL').at(-1)?.id
    const p = list.find(x => x.id === id)
    if (!p) return rest
    const cols = e.props.bodyColumns > 0 ? e.props.bodyColumns : WIDTH

    return (
      <Box flexDirection="column">
        <Box flexDirection="column">
          <Text mono dimColor wrap="truncate">
            {'─'.repeat(cols)}
          </Text>
          <Text weight="bold">codemode-preview</Text>
          {scriptView({ Box, Text }, p, cols)}
        </Box>
        {rest}
      </Box>
    )
  })
}
