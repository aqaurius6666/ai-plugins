import type { Register } from 'claude-code'

type Segment = { label: string; text: string }

const FENCE = /^\s*(`{3,}|~{3,})\s*(\S*)/
const SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/
const QUOTE = /^ {0,3}> ?/

// Split a markdown block into copyable segments: fenced code (source only), tables (raw markdown)
// and blockquotes (without the quote markers).
export const segments = (text: string): Segment[] => {
  const lines: string[] = text.split('\n')
  const out: Segment[] = []
  let tables = 0
  let codes = 0
  let quotes = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    const fence = FENCE.exec(line)

    if (fence) {
      const marker = fence[1] ?? '```'
      const body: string[] = []
      i += 1
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith(marker)) {
        body.push(lines[i] ?? '')
        i += 1
      }
      codes += 1
      out.push({ label: `code ${codes}${fence[2] ? ` (${fence[2]})` : ''}`, text: body.join('\n') })
      continue
    }

    if (QUOTE.test(line)) {
      const body = [line.replace(QUOTE, '')]
      while (QUOTE.test(lines[i + 1] ?? '')) {
        i += 1
        body.push((lines[i] ?? '').replace(QUOTE, ''))
      }
      quotes += 1
      out.push({ label: `quote ${quotes}`, text: body.join('\n') })
      continue
    }

    const isTableStart = line.includes('|') && SEPARATOR.test(lines[i + 1] ?? '')

    if (isTableStart) {
      const start = i
      while ((lines[i + 1] ?? '').includes('|') && !QUOTE.test(lines[i + 1] ?? '')) {
        i += 1
      }
      tables += 1
      out.push({ label: `table ${tables}`, text: lines.slice(start, i + 1).join('\n') })
    }
  }

  return out
}

export const register: Register = on => {
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const found = segments(e.props.text)

    if (found.length === 0 || e.props.isSummary) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box gap="sm">
          <Text dimColor>copy:</Text>
          {found.map((s, n) => (
            <Button
              key={`seg${n}`}
              label={s.label}
              onPress={async press => {
                const done = await $.ui.copy({ text: s.text, surface: press.surface })
                $.ui.toast(done.isCopied ? `Copied ${s.label}` : `Copy failed: ${done.reason}`)
              }}
            />
          ))}
        </Box>
      </Box>
    )
  })
}
