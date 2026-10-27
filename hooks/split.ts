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
