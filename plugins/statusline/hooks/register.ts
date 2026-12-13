// Display only: ui.render on StatusLine (terminal) and AgentRow, plus session.measure to know when to redraw. Nothing here touches tool output or model context.

import type { EngineInterface, Register, Timer } from 'claude-code'

import { basename, shortModel } from './format'
import { agentLine, lineOne, lineTwo, type Snapshot } from './line'

const BRANCH_TTL_MS = 10_000
const TICK_MS = 30_000

function redraw($: EngineInterface): void {
  try {
    $.ui.invalidate('ui.render')
  } catch {
    // over the 10/s cap: the next settle or tick catches up
  }
}

let branch: { at: number; value: string | null } | undefined
let tick: Timer | undefined

async function branchOf($: EngineInterface, now: number): Promise<string | null> {
  if (branch && now - branch.at < BRANCH_TTL_MS) return branch.value
  let value: string | null = null
  try {
    value = (await $.vcs.detect({ path: '.' }))?.branch ?? null
  } catch {
    // not a working copy, or files are on another machine
  }
  branch = { at: now, value }
  return value
}

async function snapshot($: EngineInterface): Promise<Snapshot> {
  const [now, usage, cwd, model, agents] = await Promise.all([
    $.clock.now(),
    $.session.usage(),
    $.session.cwd(),
    $.session.model(),
    $.agent.list(),
  ])
  return {
    now,
    startedAt: usage.startedAt,
    project: basename(cwd),
    model: shortModel(model),
    contextPercent: usage.context.percent,
    limits: usage.rateLimits,
    costUsd: usage.cost?.usd,
    branch: await branchOf($, now),
    runningSubs: agents.filter((a) => a.kind === 'local_agent' && (a.status === 'running' || a.status === 'waiting')).length,
  }
}

export const register: Register = (on) => {
  // The 5h countdown moves with the clock, not with an event.
  on('session.start', ($, e, next) => {
    tick?.cancel()
    tick = $.clock.every(TICK_MS, () => redraw($))
    return next(e)
  })

  on('session.measure', ($, e, next) => {
    redraw($)
    return next(e)
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    let text: string
    try {
      const s = await snapshot($)
      text = `${lineOne(s)}\n${lineTwo(s)}`
    } catch {
      return next(e)
    }
    return next({ ...e, props: { ...e.props, text } })
  })

  on('ui.render', { component: 'AgentRow' }, async ($, e, next) => {
    const now = await $.clock.now()
    const body = agentLine({ ...e.props, now }, shortModel)
    return next({ ...e, props: { ...e.props, body } })
  })
}
