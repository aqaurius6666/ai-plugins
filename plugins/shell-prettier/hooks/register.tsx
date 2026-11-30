import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Pending } from '../types'
import { colorize, split, summary, wrap, WIDTH } from './split'
import type { Kind } from './split'

const PANE = 'shell-prettier'
const COLOR: Record<Kind, { color?: string; weight?: 'bold'; dimColor?: boolean }> = {
  sep: { dimColor: true },
  cmd: { color: 'suggestion', weight: 'bold' },
  danger: { color: 'error', weight: 'bold' },
  flag: { color: 'warning' },
  str: { color: 'success' },
  redir: { color: 'merged', weight: 'bold' },
  arg: {},
}

const pending = atom({ plugin: 'shell-prettier', key: 'pending' } as const, [])
// shell-center, when it runs, owns the one pane: this plugin then draws a section into it
const HUB = { plugin: 'shell-center', key: 'active' } as const
const HUB_PENDING = { plugin: 'shell-center', key: 'pending' } as const
const HUB_PANE = 'shell-center'
const HUB_SECTIONS = { plugin: 'shell-center', key: 'sections' } as const

// `sections` from shell-center's settings: empty means every plugin joins its pane
async function joinsHub($: EngineInterface) {
  const list = (await $.state.get(HUB_SECTIONS).catch(() => undefined))?.value
  return !Array.isArray(list) || list.length === 0 || list.includes('shell-prettier')
}

// shell-center runs and lists this plugin among its sections
async function inHub($: EngineInterface) {
  return (await $.state.get(HUB).catch(() => undefined))?.value === true && (await joinsHub($))
}

type Els = ReturnType<EngineInterface['ui']['resolve']>

// one command: its description, the summary line, then one line per part. The two parts are
// split by a rule in the pane of its own, by a blank line in a shell-center section (whose own rule heads it)
function commandView({ Box, Text }: Pick<Els, 'Box' | 'Text'>, p: Pending, cols: number, inHubSection: boolean) {
  const parts = split(p.command)

  return (
    <Box flexDirection="column">
      {p.description && <Text>{p.description}</Text>}
      {summary(parts).map(spans => (
          <Text mono>
            {spans.map(sp => (
              <Text {...COLOR[sp.kind]}>{sp.text}</Text>
            ))}
          </Text>
        ))}
      {/* mono: a proportional `─` is wider than a cell. truncate: never wrap if the app is narrower than bodyColumns. */}
      {inHubSection ? (
        <Text> </Text>
      ) : (
        <Text mono dimColor wrap="truncate">
          {'─'.repeat(cols)}
        </Text>
      )}
      {parts.flatMap(part =>
        wrap(part.text, cols - 3).map((line, i) => (
          <Text mono>
            <Text dimColor={part.sep !== '|'} color={part.sep === '|' ? 'permission' : undefined}>
              {(i === 0 ? part.sep : '').padEnd(3)}
            </Text>
            {i === 0 ? '' : '  '}
            {colorize(line, i === 0, part.sep === '|').map((s, j) => (
              <Text {...COLOR[s.kind]}>{(j ? ' ' : '') + s.text}</Text>
            ))}
          </Text>
        )),
      )}
    </Box>
  )
}

export const register: Register = on => {
  on('tool.check', { tool: 'Bash' }, async ($, e, next) => {
    const verdict = await next(e)
    const command = (e.input as { command?: unknown }).command
    if (verdict.decision === 'ask' && e.tool_use_id && typeof command === 'string') {
      const id = e.tool_use_id
      const raw = (e.input as { description?: unknown }).description
      const description = typeof raw === 'string' && raw.trim() ? raw.trim() : undefined
      await update($, pending, list => [...list.filter(p => p.id !== id), { id, command, description }])
      // with shell-center running, its pane shows the command: no second pane
      if (!(await inHub($))) void $.ui.open({ id: PANE, title: 'Pending command' })
    }

    return verdict
  }).catch(($, e, next) => next(e))

  // tool.check runs inside this next(e), so the call is decided (and run) once it resolves.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    const left = await update($, pending, list => list.filter(p => p.id !== e.tool_use_id))
    if (left.length === 0) await $.ui.close({ id: PANE }).catch(() => {})

    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, pending)
    // Pane body width; the 3 is the separator column every line starts with.
    const cols = e.props.bodyColumns > 0 ? e.props.bodyColumns : WIDTH

    return (
      <Box flexDirection="column">
        {list.length === 0 && <Text dimColor>No command waiting.</Text>}
        {list.map(p => (
          <Box flexDirection="column" marginBottom={1}>
            {commandView({ Box, Text }, p, cols, false)}
          </Box>
        ))}
      </Box>
    )
  })

  // shell-center's pane: a section under its frame for the command it shows.
  // `plugin: '*'` with the hub's requestId; the section goes after next(e), wherever the hub sits in the chain.
  on('ui.render', { component: 'Pane', plugin: '*', requestId: HUB_PANE }, async ($, e, next) => {
    const rest = await next(e)
    if (!(await joinsHub($))) return rest
    const { Box, Text } = $.ui.resolve(e)
    const [list, shown] = await Promise.all([read($, pending), $.state.get(HUB_PENDING).then(x => x.value ?? [], () => [])])
    const id = shown.at(-1)?.id
    const p = list.find(x => x.id === id)
    if (!p) return rest
    const cols = e.props.bodyColumns > 0 ? e.props.bodyColumns : WIDTH

    return (
      <Box flexDirection="column">
        {rest}
        <Box flexDirection="column" marginTop={1}>
          <Text mono dimColor wrap="truncate">
            {'─'.repeat(cols)}
          </Text>
          <Text weight="bold">shell-prettier</Text>
          {commandView({ Box, Text }, p, cols, true)}
        </Box>
      </Box>
    )
  })
}
