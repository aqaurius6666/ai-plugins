// JavaScript highlighting for display only: a tokenizer, not a parser. A template
// literal is one string, `${…}` included; a regex is guessed from the token before it.

export type Kind = 'comment' | 'string' | 'number' | 'keyword' | 'literal' | 'call' | 'tool' | 'plain'
export type Span = { kind: Kind; text: string }

const KEYWORDS = new Set(
  ('await async break case catch class const continue debugger default delete do else export extends finally for ' +
    'from function if import in instanceof let new of return static super switch throw try typeof var void while with yield')
    .split(' '),
)
const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'this', 'NaN', 'Infinity'])
const IDENT = /[A-Za-z_$][\w$]*/y
const NUMBER = /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)n?/y
const SPACE = /\s+/y

// after these, `/` starts a regex; after a value (name, number, `)`, `]`) it divides
const VALUE_END = /[\w$)\]]$/

function stringEnd(src: string, i: number, quote: string): number {
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j]
    if (c === '\\') j++
    else if (c === quote) return j + 1
    else if (c === '\n' && quote !== '`') return j
  }
  return src.length
}

function regexEnd(src: string, i: number): number {
  let inClass = false
  for (let j = i + 1; j < src.length; j++) {
    const c = src[j]
    if (c === '\n') return -1
    if (c === '\\') j++
    else if (c === '[') inClass = true
    else if (c === ']') inClass = false
    else if (c === '/' && !inClass) {
      IDENT.lastIndex = j + 1
      return IDENT.exec(src) ? IDENT.lastIndex : j + 1
    }
  }
  return -1
}

export function tokenize(src: string): Span[] {
  const out: Span[] = []
  let last = '' // the last token that is not space or comment
  let prevWord = ''
  const push = (kind: Kind, text: string) => {
    const top = out.at(-1)
    if (top && top.kind === kind && kind === 'plain') top.text += text
    else out.push({ kind, text })
    if (kind !== 'comment' && text.trim()) last = text
  }

  for (let i = 0; i < src.length; ) {
    const c = src[i]!
    SPACE.lastIndex = i
    if (SPACE.exec(src)) {
      push('plain', src.slice(i, SPACE.lastIndex))
      i = SPACE.lastIndex
      continue
    }
    if (src.startsWith('//', i)) {
      const end = src.indexOf('\n', i)
      const j = end === -1 ? src.length : end
      push('comment', src.slice(i, j))
      i = j
      continue
    }
    if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2)
      const j = end === -1 ? src.length : end + 2
      push('comment', src.slice(i, j))
      i = j
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const j = stringEnd(src, i, c)
      push('string', src.slice(i, j))
      i = j
      continue
    }
    if (c === '/' && !(VALUE_END.test(last) && !KEYWORDS.has(last))) {
      const j = regexEnd(src, i)
      if (j > 0) {
        push('string', src.slice(i, j))
        i = j
        continue
      }
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] ?? ''))) {
      NUMBER.lastIndex = i
      if (NUMBER.exec(src)) {
        push('number', src.slice(i, NUMBER.lastIndex))
        i = NUMBER.lastIndex
        continue
      }
    }
    IDENT.lastIndex = i
    if (IDENT.exec(src)) {
      const word = src.slice(i, IDENT.lastIndex)
      const after = src.slice(IDENT.lastIndex).match(/^\s*(\?\.)?\(/)
      const member = /\.\s*$/.test(src.slice(Math.max(0, i - 8), i)) && !/\.\.\.\s*$/.test(src.slice(Math.max(0, i - 8), i))
      const kind: Kind = KEYWORDS.has(word) && !member
        ? 'keyword'
        : LITERALS.has(word) && !member
          ? 'literal'
          : after && !member && prevWord !== 'new' && (/^[A-Z]/.test(word) || word.startsWith('mcp__'))
            ? 'tool' // a call such as Bash(…) or mcp__server__tool(…): likely a tool the script calls
            : after
              ? 'call'
              : 'plain'
      push(kind, word)
      prevWord = word
      i = IDENT.lastIndex
      continue
    }
    push('plain', c)
    prevWord = ''
    i++
  }
  return out
}

// The spans of each source line, a span that crosses lines cut at each newline
export function lines(src: string): Span[][] {
  const rows: Span[][] = [[]]
  for (const sp of tokenize(src.replace(/\r\n?/g, '\n').replace(/\t/g, '  '))) {
    sp.text.split('\n').forEach((part, i) => {
      if (i > 0) rows.push([])
      if (part) rows.at(-1)!.push({ kind: sp.kind, text: part })
    })
  }
  return rows
}

// One source line cut into rows of at most `width` characters
export function wrapSpans(spans: Span[], width: number): Span[][] {
  const w = Math.max(width, 10)
  const rows: Span[][] = [[]]
  let used = 0
  for (const sp of spans) {
    let text = sp.text
    while (text) {
      if (used === w) {
        rows.push([])
        used = 0
      }
      const take = text.slice(0, w - used)
      rows.at(-1)!.push({ kind: sp.kind, text: take })
      used += take.length
      text = text.slice(take.length)
    }
  }
  return rows
}
