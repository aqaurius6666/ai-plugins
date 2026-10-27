import { expect, test } from 'claude-code/testing'

import { split } from './split'

const lines = (c: string) => split(c).map(p => `${p.sep}${p.sep ? ' ' : ''}${p.text}`)

test('splits ; && || and pipes', () => {
  expect(lines('a | rg x | head -5; curl -s u ; echo --- && b || c')).toEqual([
    'a',
    '| rg x',
    '| head -5',
    '; curl -s u',
    '; echo ---',
    '&& b',
    '|| c',
  ])
})

test('keeps ; inside quotes', () => {
  expect(lines(`echo 'a;b' "c|d"; ls`)).toEqual([`echo 'a;b' "c|d"`, '; ls'])
})

test('keeps escaped \\;', () => {
  expect(lines('find . -exec rm {} \\; ; ls')).toEqual(['find . -exec rm {} \\;', '; ls'])
})

test('keeps separators inside $( )', () => {
  expect(lines('x=$(a; b) && c')).toEqual(['x=$(a; b)', '&& c'])
})

test('splits newlines, keeping a separator before one', () => {
  expect(lines('a\nb &&\nc')).toEqual(['a', 'b', '&& c'])
})
