// Blast radius: when a Bash command is about to ask for permission, preview what it would
// do. The built-in check measures any `rm`; user rules run a dry-run command per matching
// command in a chain or pipe. One line goes under the dialog, the details to a side pane.
// Display only, never in the model's context, and the verdict passes through untouched:
// the parser's blind spots must stay cosmetic misses, never holes in a gate.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { PaneState, PreviewRun, Report } from '../types'
import { sgrLines, shownLines } from './ansi'
import { format, size } from './format'
import { parse, segments } from './parse'
import { absolute, probe, type Host } from './probe'
import { optionsOf, plan, rulesOf, SOURCES } from './rules'

const PANE = 'blast-radius'
// `/blast-radius off` stores false: the pane then opens only when asked for
const AUTO_OPEN = 'autoOpen'
const report = atom({ plugin: 'blast-radius', key: 'report' } as const, null)
// $.state outlives a hot reload of this module; plain module variables do not
const seen = atom({ plugin: 'blast-radius', key: 'seen' } as const, [] as string[])
const pane = atom({ plugin: 'blast-radius', key: 'pane' } as const, { opened: null, answered: [] } as PaneState)
const KEEP = 50
// set by shell-center once it runs: the report is drawn into its pane, so this pane stays shut
const HUB = { plugin: 'shell-center', key: 'active' } as const
const HUB_PENDING = { plugin: 'shell-center', key: 'pending' } as const
const HUB_PANE = 'shell-center'
const HUB_SECTIONS = { plugin: 'shell-center', key: 'sections' } as const

// `sections` from shell-center's settings: empty means every plugin joins its pane
async function joinsHub($: EngineInterface) {
  const list = (await $.state.get(HUB_SECTIONS).catch(() => undefined))?.value
  return !Array.isArray(list) || list.length === 0 || list.includes('blast-radius')
}

const PREVIEW_MS = 10_000
const MAX_LINES = 200

function hostOf($: EngineInterface, cwd: string, home: string | undefined): Host {
  return {
    cwd,
    home,
    run: (argv, init) => $.process.run(argv, init),
    stat: path => $.fs.stat(path).catch(() => undefined),
    list: dir => $.fs.list(dir),
  }
}

function notice($: EngineInterface, id: string, text: string) {
  try {
    $.ui.notice(id, text)
  } catch {
    // dialog already answered: nothing left to tell
  }
}

async function loadRules($: EngineInterface) {
  const sources = await Promise.all(SOURCES.map(source => $.settings.read({ source }).catch(() => undefined)))
  return rulesOf(optionsOf(sources))
}

// shell-center runs and lists this plugin among its sections
async function embedded($: EngineInterface) {
  return (await $.state.get(HUB).catch(() => undefined))?.value === true && (await joinsHub($))
}

async function autoOpen($: EngineInterface) {
  return (await $.store.get(AUTO_OPEN).catch(() => undefined)) !== false
}

// the pane opened unasked for a prompt: closed once that prompt is answered.
// Kept in $.state: a hot reload keeps it, so the pane still closes afterwards.
async function closeFor($: EngineInterface, id: string) {
  let mine = false
  await update($, pane, cur => {
    mine = cur.opened === id
    return { opened: mine ? null : cur.opened, answered: [...cur.answered.filter(a => a !== id), id].slice(-KEEP) }
  })
  if (mine) await $.ui.close({ id: PANE }).catch(() => {})
}

// opens the pane for prompt `id`, claimed for closing only when it was not open already
// (opened with `/blast-radius`, or still up for another prompt)
async function openFor($: EngineInterface, id: string) {
  const wasOpen = (await $.ui.panes().catch(() => [])).some(p => p.id === PANE)
  const placed = await $.ui.open({ id: PANE, title: 'Blast radius' }).then(
    r => r.isPlaced,
    () => false,
  )
  if (!wasOpen) {
    await update($, pane, cur => ({ ...cur, opened: id }))
    // answered while the pane was opening: close it straight away
    if ((await read($, pane)).answered.includes(id)) await closeFor($, id)
  }
  return placed
}

async function analyze($: EngineInterface, id: string, command: string) {
  const removal = parse(command)
  const { rules, errors } = await loadRules($)
  const plans = segments(command).flatMap(s => rules.flatMap(r => plan(r, s) ?? []))
  if (!removal && !plans.length) return

  const set = (fn: (r: Report) => Report) => update($, report, cur => (cur?.id === id ? fn(cur) : cur))
  const previews: PreviewRun[] = plans.map(p =>
    'skip' in p ? { ...p, state: 'done', lines: [], more: 0 } : { ...p, state: 'running', lines: [], more: 0 },
  )
  const fresh: Report = {
    id,
    command,
    rm: removal && { state: 'running', line: 'measuring…', items: [] },
    previews,
    errors,
  }
  await update($, report, () => fresh)
  // drawn into shell-center's pane when that plugin runs: one pane, not two fighting for the same prompt.
  // Else opened unasked: a narrow terminal (under 144 columns) keeps it undrawn, so the line says how to see it
  const inPrettier = await embedded($)
  const placed = inPrettier || ((await autoOpen($)) && (await openFor($, id)))
  const withHint = (...parts: (string | false | null | undefined)[]) =>
    [...parts, !placed && 'details: /blast-radius'].filter(Boolean).join(' · ')
  const dryRuns = previews.length
    ? `🔍 ${previews.length} dry-run${previews.length === 1 ? '' : 's'}${inPrettier ? ' in the Shell center pane' : placed ? ' in the Blast radius pane' : ''}`
    : ''
  notice($, id, withHint(removal && '💥 rm: measuring…', dryRuns))

  const [cwd, home] = await Promise.all([$.session.cwd(), $.env.get('HOME')])
  const host = hostOf($, cwd, home)

  const rmDone = removal
    ? probe(host, removal).then(async impact => {
        const line = format(impact)
        await set(r => ({ ...r, rm: { state: 'done', line, items: impact.items } }))
        return line
      })
    : Promise.resolve('')

  await Promise.all(
    previews.map(async (p, i) => {
      if (!p.argv) return
      const dir = absolute(host, '', p.dir || '.') ?? cwd
      const done = await host
        .run(p.argv, { cwd: dir, timeoutMs: PREVIEW_MS, ...(p.env && { env: p.env }) })
        .then(r => {
          const all = shownLines(`${r.stdout}\n${r.exitCode === 0 ? '' : (r.stderr ?? '')}`.split('\n'))
          return { exitCode: r.exitCode, lines: all.slice(0, MAX_LINES), more: Math.max(0, all.length - MAX_LINES) }
        })
        .catch((err: unknown) => ({ exitCode: -1, lines: [String(err)], more: 0 }))
      await set(r => ({ ...r, previews: r.previews.map((q, j) => (j === i ? { ...q, state: 'done', ...done } : q)) }))
    }),
  )
  notice($, id, withHint(await rmDone, dryRuns))
}

async function doctor($: EngineInterface): Promise<string> {
  const sources = await Promise.all(SOURCES.map(source => $.settings.read({ source }).catch(() => undefined)))
  const options = optionsOf(sources)
  const { rules, errors, unknownKeys } = rulesOf(options)
  const last = await read($, report)
  const open = (await $.ui.panes().catch(() => [])).some(p => p.id === PANE)
  const lines = [
    `auto-open: ${await autoOpen($)}   pane open: ${open}   drawn in shell-center: ${await embedded($)}`,
    `rules: ${rules.length ? '' : 'none'}`,
    ...rules.map(r => `  ${r.id}: match=/${r.match.source}/ preview=${r.preview}${r.color ? ' color' : ''}`),
    ...errors.map(x => `  ⚠ ${x}`),
    `unknown keys: ${unknownKeys.length ? unknownKeys.join(', ') : 'none'}`,
    `options merged with settings: ${JSON.stringify(options)}`,
  ]
  SOURCES.forEach((source, i) => {
    const s = sources[i] as { error?: string; pluginConfigs?: Record<string, { options?: unknown }> } | undefined
    if (s?.error) lines.push(`settings[${source}]: unreadable (${s.error})`)
    for (const [key, v] of Object.entries(s?.pluginConfigs ?? {})) {
      if (key !== 'blast-radius' && !key.startsWith('blast-radius@')) continue
      const opts = (v?.options ?? {}) as Record<string, unknown>
      const nested = Object.keys(opts).filter(k => typeof opts[k] === 'object' && opts[k] !== null && !Array.isArray(opts[k]))
      lines.push(`settings[${source}].pluginConfigs["${key}"].options: ${JSON.stringify(opts)}`)
      if (nested.length) lines.push(`  ! nested object value(s) ${nested.join(', ')}: ignored, use dotted keys`)
    }
  })
  lines.push(`prompts previewed this session: ${(await read($, seen)).length}`)
  lines.push(`last report: ${last ? `${last.id} $ ${last.command}` : 'none'}`)
  return lines.join('\n')
}

type TextOf = ReturnType<EngineInterface['ui']['resolve']>['Text']

// the report as rows: the pane of its own and the section in shell-center draw the same
function reportRows(Text: TextOf, r: Report) {
  const rows: ReturnType<typeof Text>[] = []
  rows.push(<Text mono dimColor>$ {r.command}</Text>)
  for (const err of r.errors) rows.push(<Text color="yellow">⚠ config: {err}</Text>)
  if (r.rm) {
    rows.push(<Text weight="bold">{r.rm.line}</Text>)
    for (const it of r.rm.items)
      rows.push(
        <Text mono>
          {'  '}
          {it.path}
          {it.kind === 'dir' ? '/' : ''}
          <Text dimColor>
            {'  '}
            {it.files} file{it.files === 1 ? '' : 's'} · {size(it.bytes)}
          </Text>
        </Text>,
      )
  }
  for (const p of r.previews) {
    rows.push(
      <Text mono weight="bold">
        🔍 {p.rule}: {p.argv ? p.argv.join(' ') : p.segment}
      </Text>,
    )
    if (p.skip) rows.push(<Text color="yellow">{'  '}skipped: {p.skip}</Text>)
    else if (p.state === 'running') rows.push(<Text dimColor>{'  '}running…</Text>)
    else {
      if (p.exitCode !== 0) rows.push(<Text color="red">{'  '}exit {p.exitCode}</Text>)
      if (!p.lines.length) rows.push(<Text dimColor>{'  '}(no output)</Text>)
      // SGR colour and style kept as the program printed them; other escapes dropped
      for (const spans of sgrLines(p.lines))
        rows.push(
          <Text mono>
            {'  '}
            {spans.map(s => (Object.keys(s.style).length ? <Text {...s.style}>{s.text}</Text> : s.text))}
          </Text>,
        )
      if (p.more) rows.push(<Text dimColor>{'  '}… {p.more} more lines</Text>)
    }
  }

  return rows
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'blast-radius',
      description: 'Show the Blast radius pane (last previewed command); `off` / `on`: stop / resume opening it by itself; `doctor`, `reload`',
      argumentHint: 'on | off | doctor | reload',
    })
    return next(e)
  })

  on('command.run', { command: 'blast-radius' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'doctor') return { text: await doctor($) }
    if (arg === 'reload') {
      // config only: pane, seen and report state are left alone
      const { rules, errors, unknownKeys } = await loadRules($)
      const problems = errors.length + unknownKeys.length
      return { text: `blast-radius: settings re-read (${rules.length} rule${rules.length === 1 ? '' : 's'}${problems ? `, ${problems} problem${problems === 1 ? '' : 's'}: see /blast-radius doctor` : ''})` }
    }
    // asked for: stays open after the prompt it was opened for
    await update($, pane, cur => ({ ...cur, opened: null }))
    if (arg === 'off') {
      await $.store.set(AUTO_OPEN, false)
      await $.ui.close({ id: PANE }).catch(() => {})
      return { text: 'Blast radius pane closed; it no longer opens by itself. `/blast-radius on` to undo.' }
    }
    if (arg === 'on') await $.store.set(AUTO_OPEN, true)
    else if (arg) return { text: `Unknown argument "${arg}": /blast-radius [on|off|doctor|reload]` }
    await $.ui.open({ id: PANE, title: 'Blast radius' })
    return { text: arg === 'on' ? 'Blast radius pane opened; it opens by itself again.' : 'Blast radius pane opened.' }
  })

  // next(e) runs the permission prompt and the tool: once it settles, the prompt is answered
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    try {
      return await next(e)
    } finally {
      await closeFor($, e.tool_use_id)
    }
  })

  on('tool.check', { tool: 'Bash' }, async ($, e, next) => {
    const verdict = await next(e)
    const id = e.tool_use_id
    const command = (e.input as { command?: unknown }).command
    if (verdict.decision !== 'ask' || !id || typeof command !== 'string') return verdict
    let isNew = false
    await update($, seen, cur => {
      isNew = !cur.includes(id)
      return isNew ? [...cur, id].slice(-KEEP) : cur
    })
    if (!isNew) return verdict
    // not awaited: the dialog opens now, the line and pane fill in as the probes finish
    analyze($, id, command).catch(err => notice($, id, `💥 could not preview (${String(err).slice(0, 60)})`))
    return verdict
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const r = await read($, report)
    if (!r) return <Text dimColor>Nothing yet: opens when a permission prompt has an rm or matches a rule.</Text>

    const rows = reportRows(Text, r)

    const room = Math.max(3, (e.viewport?.rows ?? 30) - 2)
    const shown = rows.length > room ? [...rows.slice(0, room - 1), <Text dimColor>… {rows.length - room + 1} more rows</Text>] : rows
    return <Box flexDirection="column">{shown}</Box>
  })

  // shell-center's pane: draw this report as a section under its frame, for the command it shows.
  // `plugin: '*'` with the hub's requestId: a matcher naming `plugin: 'shell-center'` is not heard by the test kit.
  on('ui.render', { component: 'Pane', plugin: '*', requestId: HUB_PANE }, async ($, e, next) => {
    const frame = await next(e)
    if (!(await joinsHub($))) return frame
    const { Box, Text } = $.ui.resolve(e)
    const [r, list] = await Promise.all([read($, report), $.state.get(HUB_PENDING).then(x => x.value ?? [], () => [])])
    if (!r || list.at(-1)?.id !== r.id) return frame
    const cols = e.props.bodyColumns > 0 ? e.props.bodyColumns : 40
    return (
      <Box flexDirection="column">
        {frame}
        <Box flexDirection="column" marginTop={1}>
          <Text mono dimColor wrap="truncate">
            {'─'.repeat(cols)}
          </Text>
          <Text weight="bold">blast-radius</Text>
          {reportRows(Text, r).slice(1)}
        </Box>
      </Box>
    )
  })
}
