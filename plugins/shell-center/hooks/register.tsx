// Shell center: one pane for the Bash command or Code Mode script waiting for approval.
// It draws nothing itself; other plugins draw their sections into it with
//   on('ui.render', { component: 'Pane', plugin: '*', requestId: 'shell-center' }, ($, e, next) =>
//     <Box>{await next(e)}{section}</Box>)
// once they read `active` true. It knows none of them, and calls next(e) so a section
// plugin below it in the chain is drawn too.
//
// `pluginConfigs.shell-center.options.sections` (plugin names) picks which plugins draw here;
// published as `sections` state, each section plugin checks its own name. A plugin left out
// opens its own pane as without the hub. Unset or empty: every plugin joins.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Pending } from '../types'

const PANE = 'shell-center'
const active = atom({ plugin: 'shell-center', key: 'active' } as const, false)
const pending = atom({ plugin: 'shell-center', key: 'pending' } as const, [] as Pending[])
const sections = atom({ plugin: 'shell-center', key: 'sections' } as const, [] as string[])
const SOURCES = ['user', 'project', 'local', 'flag', 'policy'] as const

// register's `options` only carries keys plugin.json's userConfig declares: read pluginConfigs
// per settings source, the last source setting `sections` wins
export function sectionsOf(sources: readonly unknown[]): { sections: string[]; errors: string[] } {
  let sections: string[] = []
  const errors: string[] = []
  for (const s of sources) {
    const configs = (s as { pluginConfigs?: Record<string, { options?: unknown }> } | undefined)?.pluginConfigs ?? {}
    for (const [key, v] of Object.entries(configs)) {
      if (key !== 'shell-center' && !key.startsWith('shell-center@')) continue
      const raw = (v?.options as Record<string, unknown> | undefined)?.sections
      if (raw === undefined) continue
      if (!Array.isArray(raw)) {
        errors.push(`sections in ${key} is not a list of plugin names: ignored`)
        continue
      }
      // a name may carry its marketplace: "blast-radius@aqaurius6666" joins as "blast-radius"
      sections = raw.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map(x => x.trim().split('@')[0]!)
      if (sections.length < raw.length) errors.push(`sections in ${key}: entries that are not names were dropped`)
    }
  }
  return { sections, errors }
}

async function loadSections($: EngineInterface) {
  const sources = await Promise.all(SOURCES.map(source => $.settings.read({ source }).catch(() => undefined)))
  const found = sectionsOf(sources)
  await update($, sections, () => found.sections)
  return found
}

// A Bash command waiting for an answer, or a Code Mode script (the REPL tool, its `code`) running.
// The engine lets a script run without asking (outside auto mode); the calls it makes ask on
// their own. So a script is listed from its start, and the pane opens only on an ask: a Bash
// call the script makes is then shown with the script beneath it.
async function listed($: EngineInterface, id: string | undefined, command: unknown, tool: Pending['tool']) {
  if (!id || typeof command !== 'string') return false
  await update($, pending, list => [...list.filter(p => p.id !== id), { id, command, tool }])
  return true
}

async function asked($: EngineInterface, id: string | undefined, command: unknown, tool: Pending['tool']) {
  if (await listed($, id, command, tool)) void $.ui.open({ id: PANE, title: 'Shell center' })
}

async function answered($: EngineInterface, id: string | undefined) {
  const left = await update($, pending, list => list.filter(p => p.id !== id))
  if (left.length === 0) await $.ui.close({ id: PANE }).catch(() => {})
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // sections first: a section plugin reading `active` true then sees the list too
    await loadSections($).catch(() => {})
    await update($, active, () => true)
    await $.command.register({
      name: 'shell-center',
      description: 'Show the Shell center pane; `doctor`: state and pending commands; `reload`: re-read sections',
      argumentHint: 'doctor | reload',
    })
    return next(e)
  })

  on('command.run', { command: 'shell-center' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'reload') {
      const { sections: names, errors } = await loadSections($)
      return { text: [`sections: ${names.length ? names.join(', ') : 'all plugins'}`, ...errors.map(x => `⚠ ${x}`)].join('\n') }
    }
    if (arg === 'doctor') {
      const [list, names, { errors }] = await Promise.all([
        read($, pending),
        read($, sections),
        Promise.all(SOURCES.map(source => $.settings.read({ source }).catch(() => undefined))).then(sectionsOf),
      ])
      return {
        text: [
          `active: ${await read($, active)} (section plugins draw into this pane while true)`,
          `sections: ${names.length ? `${names.join(', ')} (others open their own pane)` : 'all plugins'}`,
          ...errors.map(x => `  ⚠ ${x}`),
          `pending: ${list.length ? '' : 'none'}`,
          ...list.map(p => `  ${p.id} ${p.tool === 'REPL' ? 'script:' : '$'} ${p.command.split('\n')[0]}${p.command.includes('\n') ? ' …' : ''}`),
        ].join('\n'),
      }
    }
    if (arg) return { text: `Unknown argument "${arg}": /shell-center [doctor|reload]` }
    await $.ui.open({ id: PANE, title: 'Shell center' })
    return { text: 'Shell center pane opened.' }
  })

  on('tool.check', { tool: 'Bash' }, async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision === 'ask') await asked($, e.tool_use_id, (e.input as { command?: unknown }).command, 'Bash')
    return verdict
  }).catch(($, e, next) => next(e))

  on('tool.check', { tool: 'REPL' }, async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision === 'ask') await asked($, e.tool_use_id, (e.input as { code?: unknown }).code, 'REPL')
    return verdict
  }).catch(($, e, next) => next(e))

  // tool.check runs inside this next(e): once it resolves the prompt is answered
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    try {
      return await next(e)
    } finally {
      await answered($, e.tool_use_id)
    }
  })

  // A REPL hook must spell the tool's full name to hear the model's call
  on('tool.call', { tool: 'REPL' }, async ($, e, next) => {
    await listed($, e.tool_use_id, (e as { code?: unknown }).code, 'REPL').catch(() => false)
    try {
      return await next(e)
    } finally {
      await answered($, e.tool_use_id)
    }
  })

  // Draws nothing of its own: the pane is the sections. Passes on, so a section plugin
  // beneath this hook in the chain is drawn as well as one above it.
  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e, next) => next(e))
}
