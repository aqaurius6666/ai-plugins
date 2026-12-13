// Builds the two status-line rows and a subagent row from plain values.

import { COLOR, cut, heat, paint, pctColor, remaining, resetDay } from './format'

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Snapshot = {
  now: number
  startedAt: number
  project: string
  model: string
  contextPercent?: number
  limits: readonly Limit[]
  costUsd?: number
  branch?: string | null
  runningSubs: number
}

export function lineOne(s: Snapshot): string {
  const ctx = s.contextPercent === undefined ? 'ctx: -' : `ctx: ${heat(s.contextPercent, 20, 80)}`
  const five = s.limits.find((l) => l.kind === 'five_hour')
  const seven = s.limits.find((l) => l.kind === 'seven_day')
  let tail = ''
  if (five) {
    tail = ` | 5h: ${heat(five.percentUsed)} (${remaining(five.resetsAt, s.now)})`
    if (seven) tail += ` | 7d: ${heat(seven.percentUsed)} (${resetDay(seven.resetsAt)})`
  } else if (s.costUsd) {
    // No subscription window: the session cost is the number to watch (an estimate).
    tail = ` | ${paint(pctColor(Math.floor(s.costUsd), 0, 5), `~$${s.costUsd.toFixed(4)}`)}`
  }
  return `${s.project} [${s.model}] ${ctx}${tail}`
}

export function lineTwo(s: Snapshot): string {
  const parts: string[] = []
  if (s.branch) parts.push(paint(COLOR.purple, s.branch))
  if (s.runningSubs > 0) parts.push(s.runningSubs === 1 ? '+1 sub' : `+${s.runningSubs} subs`)
  const hours = (s.now - s.startedAt) / 3_600_000
  if (s.costUsd && hours >= 1 / 60) {
    const vel = s.costUsd / hours
    parts.push(paint(pctColor(Math.floor(vel), 0, 50), `~$${vel.toFixed(2)}/hr`))
  }
  return parts.join(' | ')
}

export type AgentLine = {
  label: string
  model?: string
  status: string
  tokenCount: number
  contextWindowSize?: number
  startTime: number
  now: number
}

// name [model] status ctx:N% Xk tok Xm
export function agentLine(a: AgentLine, shortModel: (id: string | undefined) => string): string {
  const pct = a.contextWindowSize ? Math.floor((a.tokenCount * 100) / a.contextWindowSize) : undefined
  const ctxCode = pct === undefined ? 0 : pct >= 85 ? COLOR.red : pct >= 60 ? COLOR.yellow : COLOR.green
  const status = ['running', 'in_progress'].includes(a.status)
    ? COLOR.green
    : ['failed', 'error', 'killed'].includes(a.status)
      ? COLOR.red
      : COLOR.grey
  const mins = a.startTime > 0 ? `${Math.floor((a.now - a.startTime) / 60_000)}m` : ''
  return [
    paint(COLOR.purple, cut(a.label.replace(/\s+/g, ' '), 48)),
    a.model ? paint(COLOR.grey, `[${shortModel(a.model)}]`) : '',
    paint(status, a.status),
    pct === undefined ? '' : paint(ctxCode, `ctx:${pct}%`),
    paint(COLOR.grey, `${Math.floor(a.tokenCount / 1000)}k tok ${mins}`.trim()),
  ]
    .filter(Boolean)
    .join(' ')
}
