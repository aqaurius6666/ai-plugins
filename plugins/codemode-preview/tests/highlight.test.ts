import { expect, test } from 'claude-code/testing'

import { lines, tokenize, wrapSpans } from '../hooks/highlight'

const kinds = (src: string) => tokenize(src).filter(s => s.text.trim()).map(s => `${s.kind}:${s.text}`)

test('keywords, strings, numbers, literals and comments', () => {
  expect(kinds('const n = 42 // count\nif (x === null) return "a\\"b"')).toEqual([
    'keyword:const',
    'plain: n = ',
    'number:42',
    'comment:// count',
    'plain:\n',
    'keyword:if',
    'plain: (x === ',
    'literal:null',
    'plain:) ',
    'keyword:return',
    'plain: ',
    'string:"a\\"b"',
  ].filter(x => x.slice(x.indexOf(':') + 1).trim()))
})

test('a shell call $`…` and an mcp__ call are tools, any other call a call', () => {
  const k = kinds('const [a] = await Promise.all([$`git log -3`.text()]); await mcp__x__y({}); parse(a); new Promise(r => r())')
  expect(k).toContain('tool:$')
  expect(k).toContain('string:`git log -3`')
  expect(k).toContain('tool:mcp__x__y')
  expect(k).toContain('call:all')
  expect(k).toContain('call:text')
  expect(k).toContain('call:parse')
  expect(k).toContain('call:Promise')
})

test('a method named like a keyword is a call, not a keyword', () => {
  expect(kinds('map.delete(k)')).toContain('call:delete')
})

test('regex after an operator, division after a value', () => {
  expect(kinds('const re = /a\\/b[/]/g')).toContain('string:/a\\/b[/]/g')
  expect(kinds('const half = total / 2 / 1')).not.toContain('string:/ 2 /')
})

test('a template literal and a block comment span lines', () => {
  const rows = lines('const s = `a\nb`\n/* x\ny */ z')
  expect(rows).toHaveLength(4)
  expect(rows[1]).toEqual([{ kind: 'string', text: 'b`' }])
  expect(rows[3]![0]).toEqual({ kind: 'comment', text: 'y */' })
})

test('wrapSpans cuts a line at the width, kinds kept', () => {
  const rows = wrapSpans([{ kind: 'keyword', text: 'const' }, { kind: 'plain', text: ' abcdefghij' }], 10)
  expect(rows.map(r => r.map(s => s.text).join(''))).toEqual(['const abcd', 'efghij'])
  expect(rows[0]![0]).toEqual({ kind: 'keyword', text: 'const' })
})
