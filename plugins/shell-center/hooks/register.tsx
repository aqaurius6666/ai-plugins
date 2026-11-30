// Shell center: one pane for the Bash command waiting for approval.
// It draws nothing itself; other plugins draw their sections into it with
//   on('ui.render', { component: 'Pane', plugin: '*', requestId: 'shell-center' }, ($, e, next) =>
//     <Box>{await next(e)}{section}</Box>)
// once they read `active` true. It knows none of them, and calls next(e) so a section
// plugin below it in the chain is drawn too.

import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Pending } from '../types'

const PANE = 'shell-center'
const active = atom({ plugin: 'shell-center', key: 'active' } as const, false)
const pending = atom({ plugin: 'shell-center', key: 'pending' } as const, [] as Pending[])

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await update($, active, () => true)
    await $.command.register({
      name: 'shell-center',
      description: 'Show the Shell center pane; `doctor`: state and pending commands',
      argumentHint: 'doctor',
    })
    return next(e)
  })

  on('command.run', { command: 'shell-center' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'doctor') {
      const list = await read($, pending)
      return {
        text: [
          `active: ${await read($, active)} (section plugins draw into this pane while true)`,
          `pending: ${list.length ? '' : 'none'}`,
          ...list.map(p => `  ${p.id} $ ${p.command}`),
        ].join('\n'),
      }
    }
    if (arg) return { text: `Unknown argument "${arg}": /shell-center [doctor]` }
    await $.ui.open({ id: PANE, title: 'Shell center' })
    return { text: 'Shell center pane opened.' }
  })

  on('tool.check', { tool: 'Bash' }, async ($, e, next) => {
    const verdict = await next(e)
    const command = (e.input as { command?: unknown }).command
    if (verdict.decision === 'ask' && e.tool_use_id && typeof command === 'string') {
      const id = e.tool_use_id
      await update($, pending, list => [...list.filter(p => p.id !== id), { id, command }])
      void $.ui.open({ id: PANE, title: 'Shell center' })
    }
    return verdict
  }).catch(($, e, next) => next(e))

  // tool.check runs inside this next(e): once it resolves the prompt is answered
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    try {
      return await next(e)
    } finally {
      const left = await update($, pending, list => list.filter(p => p.id !== e.tool_use_id))
      if (left.length === 0) await $.ui.close({ id: PANE }).catch(() => {})
    }
  })

  // Draws nothing of its own: the pane is the sections. Passes on, so a section plugin
  // beneath this hook in the chain is drawn as well as one above it.
  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e, next) => next(e))
}
