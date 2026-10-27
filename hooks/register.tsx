import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Pending } from '../types'
import { split, wrap } from './split'

const PANE = 'shell-prettier'
const pending = atom({ plugin: 'shell-prettier', key: 'pending' } as const, [])

export const register: Register = on => {
  on('tool.check', { tool: 'Bash' }, async ($, e, next) => {
    const verdict = await next(e)
    const command = (e.input as { command?: unknown }).command
    if (verdict.decision === 'ask' && e.tool_use_id && typeof command === 'string') {
      const id = e.tool_use_id
      await update($, pending, list => [...list.filter(p => p.id !== id), { id, command }])
      void $.ui.open({ id: PANE, title: 'Pending command' })
    }

    return verdict
  }).catch(($, e, next) => next(e))

  // tool.check runs inside this next(e), so the call is decided (and run) once it resolves.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    const left = await update($, pending, list => list.filter(p => p.id !== e.tool_use_id))
    if (left.length === 0) await $.ui.close({ id: PANE })

    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, pending)

    return (
      <Box flexDirection="column">
        {list.length === 0 && <Text dimColor>No command waiting.</Text>}
        {list.map(p => (
          <Box flexDirection="column" marginBottom={1}>
            {split(p.command).flatMap(part =>
              wrap(part.text).map((line, i) => (
                <Text mono>
                  <Text dimColor>{(i === 0 ? part.sep : '').padEnd(3)}</Text>
                  {i === 0 ? line : `  ${line}`}
                </Text>
              )),
            )}
            <Text dimColor>original:</Text>
            <Text mono dimColor>
              {p.command}
            </Text>
          </Box>
        ))}
      </Box>
    )
  })
}
