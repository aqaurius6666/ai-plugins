import { expect, test } from 'claude-code/testing'

import { basename, pctColor, remaining, shortModel } from '../hooks/format'
import { agentLine, lineOne, lineTwo, type Snapshot } from '../hooks/line'

const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')

const base: Snapshot = {
  now: Date.parse('2026-12-13T10:00:00Z'),
  startedAt: Date.parse('2026-12-13T08:00:00Z'),
  project: 'aqaurius6666',
  model: 'opus-5-5',
  contextPercent: 42,
  limits: [
    { kind: 'five_hour', percentUsed: 23.4, resetsAt: '2026-12-13T12:30:00Z' },
    { kind: 'seven_day', percentUsed: 61, resetsAt: '2026-12-18T09:00:00Z' },
  ],
  branch: 'main',
  runningSubs: 0,
}

test('pctColor runs green to red', () => {
  expect(pctColor(0, 0, 100)).toBe(40)
  expect(pctColor(100, 0, 100)).toBe(160) // the old script's darkest red
  expect(pctColor(-5, 0, 100)).toBe(pctColor(0, 0, 100))
})

test('remaining and shortModel', () => {
  const now = Date.parse('2026-12-13T10:00:00Z')
  expect(remaining('2026-12-13T10:45:00Z', now)).toBe('45m')
  expect(remaining('2026-12-13T12:05:00Z', now)).toBe('2h05m')
  expect(remaining('2026-12-13T09:00:00Z', now)).toBe('0m')
  expect(remaining(undefined, now)).toBe('?')
  expect(shortModel('claude-opus-5-5-20261001')).toBe('opus-5-5')
  expect(basename('/home/a/codes/')).toBe('codes')
})

test('line one on a subscription', () => {
  const text = plain(lineOne(base))
  expect(text).toMatch(/^aqaurius6666 \[opus-5-5\] ctx: 42% \| 5h: 23% \(2h30m\) \| 7d: 61% \(\w{3}\d+:\d\d[AP]M\)$/)
})

test('line one on an API key shows the cost, not the windows', () => {
  expect(plain(lineOne({ ...base, limits: [], costUsd: 1.5 }))).toBe('aqaurius6666 [opus-5-5] ctx: 42% | ~$1.5000')
  expect(plain(lineOne({ ...base, limits: [], contextPercent: undefined }))).toBe('aqaurius6666 [opus-5-5] ctx: -')
})

test('line two: branch, subs, cost per hour', () => {
  expect(plain(lineTwo(base))).toBe('main')
  expect(plain(lineTwo({ ...base, runningSubs: 2, costUsd: 4 }))).toBe('main | +2 subs | ~$2.00/hr')
  expect(plain(lineTwo({ ...base, branch: null, runningSubs: 1 }))).toBe('+1 sub')
})

test('agent row', () => {
  const text = plain(
    agentLine(
      { label: 'Explore the repo', model: 'claude-haiku-5-5', status: 'running', tokenCount: 50_000, contextWindowSize: 200_000, startTime: 0, now: 0 },
      shortModel,
    ),
  )
  expect(text).toBe('Explore the repo [haiku-5-5] running ctx:25% 50k tok')
})
