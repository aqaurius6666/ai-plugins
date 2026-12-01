// A preview's output as styled spans: SGR colours and styles become Text props, as a
// terminal would draw them. Every other escape (cursor moves, OSC 8 links, charset
// switches) is dropped, and a carriage return starts the line over, as a progress bar does.

export type Style = {
  color?: string
  backgroundColor?: string
  weight?: 'bold'
  dimColor?: boolean
  italic?: boolean
  underline?: boolean
  strikethrough?: boolean
  inverse?: boolean
}

export type Span = { text: string; style: Style }

// the 8 basic colours (and their bright twins) by theme key, so they follow the person's
// theme in light and dark: black and white would vanish on one of them
const BASIC = ['inactive', 'error', 'success', 'warning', 'ide', 'merged', 'suggestion', 'text'] as const

const CUBE = [0, 95, 135, 175, 215, 255]
const hex = (...rgb: number[]) => `#${rgb.map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('')}`

function color256(n: number): string | undefined {
  if (!(n >= 0 && n <= 255)) return undefined
  if (n < 16) return BASIC[n % 8]
  if (n < 232) return hex(CUBE[Math.floor((n - 16) / 36)]!, CUBE[Math.floor((n - 16) / 6) % 6]!, CUBE[(n - 16) % 6]!)
  const g = 8 + 10 * (n - 232)
  return hex(g, g, g)
}

const num = (p: string | undefined) => (p ? Number(p) : 0)

// one SGR sequence's parameters applied to the running style. `;` separates codes;
// `:` keeps an extended colour in one code (`38:2::r:g:b`, `38:5:n`)
function apply(params: string, cur: Style): Style {
  const groups = params === '' ? ['0'] : params.split(';')
  const s: Style = { ...cur }
  for (let i = 0; i < groups.length; i++) {
    const sub = groups[i]!.split(':')
    const c = num(sub[0])
    if (c === 0) for (const k of Object.keys(s) as (keyof Style)[]) delete s[k]
    else if (c === 1) s.weight = 'bold'
    else if (c === 2) s.dimColor = true
    else if (c === 3) s.italic = true
    else if (c === 4 || c === 21) s.underline = true
    else if (c === 7) s.inverse = true
    else if (c === 9) s.strikethrough = true
    else if (c === 22) (delete s.weight, delete s.dimColor)
    else if (c === 23) delete s.italic
    else if (c === 24) delete s.underline
    else if (c === 27) delete s.inverse
    else if (c === 29) delete s.strikethrough
    else if (c >= 30 && c <= 37) s.color = BASIC[c - 30]
    else if (c >= 90 && c <= 97) s.color = BASIC[c - 90]
    else if (c === 39) delete s.color
    else if (c >= 40 && c <= 47) s.backgroundColor = BASIC[c - 40]
    else if (c >= 100 && c <= 107) s.backgroundColor = BASIC[c - 100]
    else if (c === 49) delete s.backgroundColor
    else if (c === 38 || c === 48) {
      let args: number[]
      if (sub.length > 1) args = sub.slice(1).map(num)
      else {
        const kind = num(groups[i + 1])
        const n = kind === 5 ? 1 : kind === 2 ? 3 : 0
        args = groups.slice(i + 1, i + 2 + n).map(num)
        i += 1 + n
      }
      // `2;r;g;b`, `2:r:g:b`, or `2::r:g:b` with a colour-space id first
      const value = args[0] === 5 ? color256(args[1]!) : args[0] === 2 && args.length >= 4 ? hex(...args.slice(-3)) : undefined
      if (value) s[c === 38 ? 'color' : 'backgroundColor'] = value
    }
  }
  return s
}

// CSI (SGR when it ends in `m`), OSC up to BEL or ST, or any other escape
const ESCAPE = /\x1b(?:\[([0-?]*)[ -/]*([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)?|[ -/]*[0-~]?)|\r/g
// C0 controls a Text refuses, tab kept
const CONTROL = /[\x00-\x08\x0b-\x1f\x7f\x9b]/g

// the lines of one output: the style carries over line ends, as on a terminal
export function sgrLines(lines: readonly string[]): Span[][] {
  let style: Style = {}
  return lines.map(raw => {
    let spans: Span[] = []
    const push = (text: string) => {
      const clean = text.replace(CONTROL, '')
      if (clean) spans.push({ text: clean, style })
    }
    const line = raw.replace(/\r+$/, '')
    let at = 0
    for (const m of line.matchAll(ESCAPE)) {
      push(line.slice(at, m.index))
      at = m.index + m[0].length
      if (m[0] === '\r') spans = []
      else if (m[2] === 'm') style = apply(m[1]!, style)
    }
    push(line.slice(at))
    return spans
  })
}

export const plain = (line: string) => sgrLines([line])[0]!.map(s => s.text).join('')

// drops the lines that show nothing, keeping their SGR codes for the next line shown,
// so a colour set on a line of its own still reaches the text after it
export function shownLines(lines: readonly string[]): string[] {
  const out: string[] = []
  let carry = ''
  for (const l of lines) {
    if (plain(l).trim()) {
      out.push(carry + l)
      carry = ''
    } else carry += l.match(/\x1b\[[0-9;:]*m/g)?.join('') ?? ''
  }
  return out
}
