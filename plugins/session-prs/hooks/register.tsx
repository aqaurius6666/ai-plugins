import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Pr, PrStatus } from '../types'

const PANE = 'session-prs'
const REFRESH_MS = 60_000
// Marquee: one character per tick.
const TICK_MS = 250
const GAP = '   ·   '
// Columns the band's other cells take ("PRs:", the Hide button, gaps), plus slack.
const CHROME = 18
const isHidden = atom({ plugin: 'session-prs', key: 'isHidden' } as const, false)
// Change the tag when Pr's fields change: it declines what an earlier
// version stored, which outlives a reload.
// Frame counter of the marquee. Only a band that scrolls reads it.
const tick = atom({ plugin: 'session-prs', key: 'tick' } as const, 0)
const prs = atom({ plugin: 'session-prs', key: 'prs' } as const, [], {
  shape: 'prs-2',
})

// Any PR URL in a Bash result is recorded, whichever command printed it.
const URL = /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)/g

// gh says the PR or repo does not exist (a URL quoted from a test, doc or log):
// drop it. Auth, SSO and network errors are not "gone": keep the PR and retry.
const GONE = /could not resolve to a (pullrequest|repository)|\b404\b|not found/i

type Check = { conclusion?: string; status?: string; state?: string }

const checksOf = (rollup: Check[]): PrStatus['checks'] => {
  if (rollup.length === 0) return 'none'
  const bad = ['FAILURE', 'TIMED_OUT', 'CANCELLED', 'ERROR', 'STARTUP_FAILURE']
  const flat = rollup.map(c => (c.conclusion || c.state || c.status || '').toUpperCase())
  if (flat.some(s => bad.includes(s))) return 'failing'
  if (flat.some(s => ['', 'PENDING', 'IN_PROGRESS', 'QUEUED', 'EXPECTED'].includes(s)))
    return 'pending'
  return 'passing'
}

// Read-only: `gh pr view` only. Needs the GitHub CLI, logged in.
const fetchStatus = async (
  $: any,
  pr: Pr,
): Promise<Partial<Pr> & { isGone?: true }> => {
  try {
    const run = await $.process.run(
      [
        'gh', 'pr', 'view', pr.url, '--json',
        'title,state,isDraft,reviewDecision,mergeable,statusCheckRollup',
      ],
      { timeoutMs: 20_000 },
    )
    if (run.exitCode !== 0) {
      const message = `${run.stderr} ${run.stdout}`
      if (GONE.test(message)) return { isGone: true, checkedAt: Date.now() }
      return { error: (run.stderr || 'gh failed').slice(0, 120), checkedAt: Date.now() }
    }
    const j = JSON.parse(run.stdout)
    const status: PrStatus = {
      state: j.state,
      isDraft: Boolean(j.isDraft),
      review: j.reviewDecision || 'none',
      checks: checksOf(j.statusCheckRollup ?? []),
      mergeable: j.mergeable || 'UNKNOWN',
    }
    return { title: j.title, status, error: undefined, checkedAt: Date.now() }
  } catch (err) {
    return { error: String(err).slice(0, 120), checkedAt: Date.now() }
  }
}

// MERGED and CLOSED are final, so only open (or never-checked) PRs are polled.
const refresh = async ($: any) => {
  const todo = (await read($, prs)).filter(
    p => !p.status || p.status.state === 'OPEN',
  )
  for (const pr of todo) {
    const { isGone, ...patch } = await fetchStatus($, pr)
    await update($, prs, list =>
      isGone
        ? list.filter(p => p.url !== pr.url)
        : list.map(p => (p.url === pr.url ? { ...p, ...patch } : p)),
    )
  }
  $.ui.status(summary(await read($, prs)))
}

// One short token for the band: `#123 ✓`, `#124 ✗`, `#125 …`, `#126 merged`.
const short = (p: Pr): string => {
  const s = p.status
  if (!s) return `#${p.number} …`
  if (s.state !== 'OPEN') return `#${p.number} ${s.state.toLowerCase()}`
  const mark = { passing: '✓', failing: '✗', pending: '…', none: '·' }[s.checks]
  return `#${p.number} ${s.isDraft ? 'draft ' : ''}${mark}`
}

// The long form for the marquee: `org/repo#123 ✓`.
const long = (p: Pr): string => short(p).replace(/^#\d+/, `${p.repo}#${p.number}`)

// Status line summary: `PRs 3 · 1 ✗ · 1 merged`.
const summary = (list: Pr[]): string | undefined => {
  if (list.length === 0) return undefined
  const failing = list.filter(p => p.status?.checks === 'failing').length
  const merged = list.filter(p => p.status?.state === 'MERGED').length
  return [`PRs ${list.length}`, failing && `${failing} ✗`, merged && `${merged} merged`]
    .filter(Boolean)
    .join(' · ')
}

const label = (p: Pr): string => {
  if (p.error && !p.status) return 'status unavailable'
  if (!p.status) return 'checking...'
  const s = p.status
  if (s.state !== 'OPEN') return s.state.toLowerCase()
  return [
    s.isDraft ? 'draft' : 'open',
    `checks ${s.checks}`,
    `review ${s.review.toLowerCase().replace('_', ' ')}`,
    s.mergeable === 'CONFLICTING' ? 'conflicts' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const name of ['prs', 'pr-list']) {
      await $.command.register({
        name,
        description: 'Show every pull request this session created, with status',
      })
    }
    void $.clock.every(REFRESH_MS, () => void refresh($))
    // Redraws only the bands that read `tick`, and only while one could show.
    void $.clock.every(TICK_MS, async () => {
      if ((await read($, prs)).length === 0 || (await read($, isHidden))) return
      await update($, tick, n => (n + 1) % 1_000_000)
    })

    return next(e)
  })

  for (const command of ['prs', 'pr-list']) {
    on('command.run', { command }, async $ => {
      await $.ui.open({ id: PANE, title: 'Session PRs' })
      void refresh($)

      return { text: 'Session PRs pane opened.' }
    })
  }

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const out = String(
      (ran.result as { stdout?: string } | undefined)?.stdout ?? '',
    )
    const found: Pr[] = [...out.matchAll(URL)].map(m => ({
      url: m[0],
      repo: m[1] ?? '',
      number: Number(m[2] ?? 0),
      at: Date.now(),
    }))
    if (found.length === 0) return ran

    await update($, prs, list => {
      const seen = new Set(list.map(p => p.url))
      const fresh = found.filter(p => {
        if (seen.has(p.url)) return false
        seen.add(p.url) // the same URL twice in one output counts once
        return true
      })
      return [...list, ...fresh]
    })
    $.ui.status(summary(await read($, prs)))
    void refresh($)

    return ran
  }).catch(($, e, next) => next(e)) // tracking must never break a Bash call

  // The band above the prompt: one row, nothing when no PR was seen or hidden.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, prs)
    if (e.props.hasSurvey || list.length === 0 || (await read($, isHidden))) {
      return next(e)
    }

    const { Box, Button, Link, Text } = $.ui.resolve(e)
    const shown = list.slice(-6)
    const width = Math.max(10, (e.props.bodyColumns ?? 120) - CHROME)
    const hide = <Button key="hide" label="Hide" onPress={() => update($, isHidden, () => true)} />

    // Fits: static, every PR a link.
    const full = shown.map(long).join(GAP)
    if (full.length <= width) {
      return (
        <Box gap="sm">
          <Text dimColor>PRs:</Text>
          {shown.map(p => (
            <Link key={p.url} href={p.url}>
              {long(p)}
            </Link>
          ))}
          {hide}
        </Box>
      )
    }

    // Too long: scroll it. The pointer cannot reach this module, so "stop on
    // hover" is a swap the surface does itself: a static, clickable row of the
    // short tokens is drawn over the marquee while the pointer is on it.
    const loop = full + GAP
    const at = (await read($, tick)) % loop.length
    const frame = (loop + loop).slice(at, at + width)
    const rest = shown.map(short).join(' ')

    return (
      <Box gap="sm">
        <Text dimColor>PRs:</Text>
        <Box key="marquee" position="relative" width={width}>
          <Text wrap="truncate-end">{frame}</Text>
          <Box position="absolute" top={0} left={0} width={width} display="none" hover={{ display: 'flex' }}>
            {shown.map(p => (
              <Link key={p.url} href={p.url}>
                {short(p) + ' '}
              </Link>
            ))}
            <Text>{' '.repeat(Math.max(0, width - rest.length - 1))}</Text>
          </Box>
        </Box>
        {hide}
      </Box>
    )
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Link, Text } = $.ui.resolve(e)
    const list = await read($, prs)
    const hidden = await read($, isHidden)

    return (
      <Box flexDirection="column" gap={1}>
        <Box gap="sm">
          <Button key="refresh" onPress={() => void refresh($)}>Refresh</Button>
          <Button key="toggle-band" onPress={() => update($, isHidden, h => !h)}>
            {hidden ? 'Show band' : 'Hide band'}
          </Button>
        </Box>
        {list.length === 0 && <Text dimColor>No PR created yet.</Text>}
        {list.map(p => (
          <Box flexDirection="column">
            <Text bold>
              {p.repo}#{p.number}
              {p.title ? ` ${p.title}` : ''}
            </Text>
            <Text dimColor>{label(p)}</Text>
            <Link href={p.url}>{p.url}</Link>
          </Box>
        ))}
      </Box>
    )
  })
}
