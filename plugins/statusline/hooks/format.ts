// Pure formatting: colours, durations, names. No engine calls, so tests need no engine.

export const COLOR = { green: 40, yellow: 220, red: 196, grey: 245, purple: 141 } as const

export function paint(code: number, text: string): string {
  return `\x1b[38;5;${code}m${text}\x1b[0m`
}

// Green at lo, yellow in the middle, red at hi: a 256-colour index.
export function pctColor(pct: number, lo: number, hi: number): number {
  const t = (Math.max(lo, Math.min(hi, pct)) - lo) / (hi - lo)
  const [r, g] =
    t <= 0.5
      ? [Math.trunc((t / 0.5) * 255), 215]
      : [Math.trunc(255 + ((t - 0.5) / 0.5) * (215 - 255)), Math.trunc(215 * (1 - (t - 0.5) / 0.5))]
  const to6 = (c: number) => Math.round((c / 255) * 5)
  return 16 + 36 * to6(r) + 6 * to6(g) + to6(0)
}

export function heat(pct: number, lo = 0, hi = 100): string {
  return paint(pctColor(pct, lo, hi), `${Math.round(pct)}%`)
}

// "12m", "3h05m", "0m" for a window that has reset, "?" for no reading.
export function remaining(resetsAt: string | undefined, now: number): string {
  if (!resetsAt) return '?'
  const at = Date.parse(resetsAt)
  if (Number.isNaN(at)) return '?'
  const s = Math.max(0, Math.floor((at - now) / 1000))
  if (s < 3600) return `${Math.floor(s / 60)}m`
  return `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`
}

// "Sat3:04PM" in the machine's time zone.
export function resetDay(resetsAt: string | undefined): string {
  if (!resetsAt) return '?'
  const d = new Date(resetsAt)
  if (Number.isNaN(d.getTime())) return '?'
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
  const h = d.getHours()
  return `${day}${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${h < 12 ? 'AM' : 'PM'}`
}

// "claude-opus-5-5-20261001" -> "opus-5-5"
export function shortModel(id: string | undefined): string {
  return id ? id.replace(/^claude-/, '').replace(/-\d{8}$/, '') : '?'
}

export function basename(path: string): string {
  return path.replace(/\/+$/, '').split('/').pop() || path
}

export function cut(text: string, n: number): string {
  return text.length > n ? text.slice(0, n) : text
}
