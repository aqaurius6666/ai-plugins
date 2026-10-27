import { expect, test } from 'claude-code/testing'

import { split, wrap } from './split'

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

test('wrap keeps a short command whole', () => {
  expect(wrap('ls -la /tmp')).toEqual(['ls -la /tmp'])
})

test('wrap puts each flag and its value on a line', () => {
  const cmd = `find . -name '*.ts' -not -path './node_modules/*' -type f -exec grep -l 'foo bar' {} \;`
  expect(wrap(cmd)).toEqual([
    'find .',
    "-name '*.ts'",
    '-not',
    "-path './node_modules/*'",
    '-type f',
    "-exec grep -l 'foo bar' {} \;",
  ])
})

test('wrap keeps --flag=value, $( ) and quoted spaces whole', () => {
  const cmd = `docker run --rm --name=web -e "A=1 2" -v $(pwd):/app -p 8080:80 nginx:latest`
  expect(wrap(cmd, 40)).toEqual([
    'docker run',
    '--rm',
    '--name=web',
    '-e "A=1 2"',
    '-v $(pwd):/app',
    '-p 8080:80',
    'nginx:latest',
  ])
})
