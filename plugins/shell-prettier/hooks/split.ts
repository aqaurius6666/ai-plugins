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

export type Kind = 'sep' | 'cmd' | 'danger' | 'flag' | 'str' | 'redir' | 'arg'
export type Span = { text: string; kind: Kind }

const DANGER = ['rm', 'rmdir', 'sudo', 'dd', 'mkfs', 'shred', 'kill', 'killall', 'truncate', 'env', 'printenv', 'chmod', 'mv']
// A shell or interpreter fed by a pipe runs whatever came in: `curl … | sh`.
const SHELLS = ['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'python', 'python3', 'node', 'perl']
const isShell = (t: string) => SHELLS.includes(t.slice(t.lastIndexOf('/') + 1))
// A command name, a path to one trimmed to its file name (`/bin/rm` is `rm`).
const isDangerCmd = (t: string) => DANGER.includes(t.slice(t.lastIndexOf('/') + 1))
// Shell startup files, secrets and credentials: reading or writing them is risky.
const SENSITIVE =
  /(^|[\/=:'"])(\.(zshrc|zshenv|zprofile|zlogin|bashrc|bash_profile|bash_login|profile|env(\.[\w.-]+)?|envrc|netrc|npmrc|pypirc|git-credentials|ssh|aws|gnupg|kube|docker)|id_(rsa|ecdsa|ed25519)[\w.]*)([\/'"]|$)/
export const isSensitive = (t: string) => SENSITIVE.test(t)
const DANGER_FLAGS = [...EXEC, '-delete']
const REDIR = /^(\d*>>?|&>>?|\d*<)/

// One display line as colored spans. `first` is true for the line that holds the
// command name (the first line of a part); `piped` when that part reads a pipe.
// Display only; spacing is normalised.
export function colorize(line: string, first: boolean, piped = false): Span[] {
  const out: Span[] = []
  let cmdDone = !first
  let redirTarget = false

  for (const tok of tokens(line)) {
    let kind: Kind
    if (redirTarget) {
      kind = isSensitive(tok) ? 'danger' : 'redir'
      redirTarget = false
    } else if (REDIR.test(tok)) {
      kind = isSensitive(tok) ? 'danger' : 'redir'
      redirTarget = REDIR.exec(tok)![0] === tok
    } else if (!cmdDone && !/^\w+=/.test(tok)) {
      kind = isDangerCmd(tok) || isSensitive(tok) || (piped && isShell(tok)) ? 'danger' : 'cmd'
      cmdDone = true
    } else if (isFlag(tok)) {
      kind = DANGER_FLAGS.includes(tok) ? 'danger' : 'flag'
    } else if (isSensitive(tok)) {
      kind = 'danger'
    } else if (/^['"`]/.test(tok)) {
      kind = 'str'
    } else {
      kind = 'arg'
    }
    out.push({ text: tok, kind })
  }

  return out
}

const short = (t: string) => (t.length > 24 ? t.slice(0, 23) + '…' : t)
// A path is trimmed to its last part: that says what it is.
const tail = (t: string) => t.replace(/\/+$/, '').slice(t.replace(/\/+$/, '').lastIndexOf('/') + 1) || t

// One line for the whole command: each part's command name (plus its first argument, a path trimmed
// to its last part, plus a redirect target), joined by
// its separator. Display only.
export function summary(parts: Part[]): Span[][] {
  const lines: Span[][] = [[]]
  parts.forEach((p, n) => {
    // `;` and newline start a new line; `|`, `&&`, `||` continue the current one.
    if (n && (p.sep === ';' || p.sep === '')) lines.push([])
    const out = lines[lines.length - 1]
    if (n && out.length) out.push({ text: p.sep === '|' ? ' | ' : ` ${p.sep} `, kind: 'sep' })
    const t = tokens(p.text)
    let i = 0
    // Leading assignments show as their name: `F=/home` is `F=`.
    const vars: Span[] = []
    for (; i < t.length && /^\w+=/.test(t[i]); i++) {
      const v = t[i].slice(0, t[i].indexOf('=') + 1)
      vars.push({ text: (vars.length ? ' ' : '') + v, kind: isSensitive(t[i]) ? 'danger' : 'arg' })
    }
    out.push(...vars)
    if (i >= t.length) return
    if (vars.length) out.push({ text: ' ', kind: 'sep' })
    let name = t[i++]
    // A path to a script: keep the file name (the tail), not the long directory.
    if (name.includes('/') && !name.endsWith('/')) name = tail(name)
    let danger = isDangerCmd(name) || (p.sep === '|' && isShell(name))
    // The command plus its first argument (not a flag or redirect).
    let arg: string | undefined
    for (const a of t.slice(i)) {
      if (REDIR.test(a)) break
      if (!isFlag(a)) {
        arg = a
        if (isSensitive(a)) danger = true
        break
      }
    }
    if (arg) arg = arg.includes('/') && !/^['"`]/.test(arg) ? tail(arg) : short(arg)
    out.push({ text: short(name) + (arg ? ' ' + arg : ''), kind: danger ? 'danger' : 'cmd' })
    for (; i < t.length; i++) {
      const m = REDIR.exec(t[i])
      if (!m) continue
      const target = m[0] === t[i] ? t[i + 1] : t[i].slice(m[0].length)
      if (target) out.push({ text: ` ${m[0]} ${short(target)}`, kind: isSensitive(target) ? 'danger' : 'redir' })
    }
  })

  return lines
}
