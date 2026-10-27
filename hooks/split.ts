export type Part = { sep: string; text: string }

const SEPS = ['&&', '||', ';', '|', '\n']

// Display only: never feed the result back to a shell. Not a full parser:
// heredocs and comments are not understood.
export function split(command: string): Part[] {
  const parts: Part[] = []
  let sep = ''
  let text = ''
  let quote: "'" | '"' | '`' | null = null
  let depth = 0

  const push = (next: string) => {
    // A newline right after `;`, `&&` or `|` keeps that separator.
    if (text.trim() === '' && next === '') return
    if (text.trim() !== '') parts.push({ sep, text: text.trim() })
    sep = next
    text = ''
  }

  for (let i = 0; i < command.length; i++) {
    const c = command[i]

    if (c === '\\' && quote !== "'") {
      text += c + (command[i + 1] ?? '')
      i++
      continue
    }
    if (quote) {
      if (c === quote) quote = null
      text += c
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c
      text += c
      continue
    }
    if (c === '(') depth++
    if (c === ')' && depth > 0) depth--

    const found = depth === 0 && SEPS.find(s => command.startsWith(s, i))
    if (found) {
      push(found === '\n' ? '' : found)
      i += found.length - 1
      continue
    }
    text += c
  }
  push('')

  return parts
}

export const WIDTH = 80

// Splits on top-level whitespace, keeping quotes, `\x` and `( )` whole.
function tokens(text: string): string[] {
  const out: string[] = []
  let tok = ''
  let quote: "'" | '"' | '`' | null = null
  let depth = 0

  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '\\' && quote !== "'") {
      tok += c + (text[i + 1] ?? '')
      i++
      continue
    }
    if (quote) {
      if (c === quote) quote = null
      tok += c
      continue
    }
    if (c === "'" || c === '"' || c === '`') quote = c
    if (c === '(') depth++
    if (c === ')' && depth > 0) depth--
    if (depth === 0 && /\s/.test(c)) {
      if (tok) out.push(tok)
      tok = ''
      continue
    }
    tok += c
  }
  if (tok) out.push(tok)

  return out
}

const isFlag = (t: string) => t.startsWith('-') && t !== '-'
const EXEC = ['-exec', '-execdir', '-ok', '-okdir']

// One part's text as display lines: whole if it fits in `width`, else the
// command first, then one flag (with its value) or argument per line.
// Guesses: a flag takes the next token as value when that token is not a flag.
export function wrap(text: string, width = WIDTH): string[] {
  if (text.length <= width) return [text]
  const t = tokens(text)
  let i = 0
  while (i < t.length && !isFlag(t[i])) i++
  const lines = [t.slice(0, i).join(' ')]

  while (i < t.length) {
    const tok = t[i++]
    let line = [tok]
    if (EXEC.includes(tok)) {
      while (i < t.length) {
        const next = t[i++]
        line.push(next)
        if (next === '\;' || next === ';' || next === '+') break
      }
    } else if (isFlag(tok) && tok !== '--' && !tok.includes('=') && i < t.length && !isFlag(t[i])) {
      line.push(t[i++])
    }
    lines.push(line.join(' '))
  }

  return lines.filter(l => l !== '')
}
