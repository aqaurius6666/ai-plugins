import { expect, test } from 'claude-code/testing'

import { colorize, split, summary, wrap } from '../hooks/split'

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

test('colorize tags command, flags, strings, redirects', () => {
  const k = (l: string, first = true) => colorize(l, first).map(s => `${s.kind}:${s.text}`)
  expect(k(`printf '%s\\n' 'x' > dbg_test.go`)).toEqual([
    'cmd:printf',
    "str:'%s\\n'",
    "str:'x'",
    'redir:>',
    'redir:dbg_test.go',
  ])
  expect(k('rm -rf /tmp/x')).toEqual(['danger:rm', 'flag:-rf', 'arg:/tmp/x'])
  expect(k('FOO=1 go test -v .')).toEqual(['arg:FOO=1', 'cmd:go', 'arg:test', 'flag:-v', 'arg:.'])
  expect(k('-exec cat {} \;', false)).toEqual(['danger:-exec', 'arg:cat', 'arg:{}', 'arg:\;'])
})

test('summary: one line, names + redirect target, joined by separators', () => {
  const s = (c: string) => summary(split(c)).map(l => l.map(x => x.text).join('')).join('\n')
  expect(s(`cd /a/b ; printf '%s' x > dbg_test.go ; go test -v . | head ; rm dbg_test.go`)).toEqual(
    'cd b\nprintf \'%s\' > dbg_test.go\ngo test | head\nrm dbg_test.go',
  )
  expect(s('FOO=1 git add . && git commit -m x')).toEqual('FOO= git add && git commit')
  expect(s('F=/home; cd $F')).toEqual('F=\ncd $F')
  expect(s('A=1 B=2 make')).toEqual('A= B= make')
  // Long script path: show the file name and subcommand, not the path head.
  expect(s('printf x | /Users/a.b/.claude/skills/create-pr/scripts/git-ops.sh update-pr --body 2>&1 | tail -2')).toEqual(
    'printf x | git-ops.sh update-pr 2> &1 | tail',
  )
  expect(s('./run.sh -v')).toEqual('run.sh')
  expect(s('cat /Users/a.b/codes/proj/README.md')).toEqual('cat README.md')
})

test('danger: env, rm by path, shell rc files and secrets', () => {
  const k = (l: string) => colorize(l, true).map(s => `${s.kind}:${s.text}`)
  expect(k('env')).toEqual(['danger:env'])
  expect(k('printenv HOME')).toEqual(['danger:printenv', 'arg:HOME'])
  expect(k('/bin/rm x')).toEqual(['danger:/bin/rm', 'arg:x'])
  expect(k('cat ~/.zshrc')).toEqual(['cmd:cat', 'danger:~/.zshrc'])
  expect(k('echo x >> ~/.bashrc')).toEqual(['cmd:echo', 'arg:x', 'redir:>>', 'danger:~/.bashrc'])
  expect(k('cat .env.local')).toEqual(['cmd:cat', 'danger:.env.local'])
  expect(k('cat ~/.ssh/id_ed25519')).toEqual(['cmd:cat', 'danger:~/.ssh/id_ed25519'])
  expect(k('cat .environment')).toEqual(['cmd:cat', 'arg:.environment'])
  const sum = (c: string) => summary(split(c)).flat().map(x => `${x.kind}:${x.text}`)
  expect(sum('cat ~/.zshrc')).toEqual(['danger:cat .zshrc'])
  expect(sum('echo x > .env')).toEqual(['cmd:echo x', 'danger: > .env'])
})

test('danger: chmod, mv, a shell fed by a pipe', () => {
  const k = (l: string, piped = false) => colorize(l, true, piped).map(s => `${s.kind}:${s.text}`)
  expect(k('chmod 777 x')).toEqual(['danger:chmod', 'arg:777', 'arg:x'])
  expect(k('mv a b')).toEqual(['danger:mv', 'arg:a', 'arg:b'])
  expect(k('sh', true)).toEqual(['danger:sh'])
  expect(k('bash script.sh')).toEqual(['cmd:bash', 'arg:script.sh'])
  expect(k('python3', true)).toEqual(['danger:python3'])
  expect(k('node', true)).toEqual(['danger:node'])
  expect(k('perl', true)).toEqual(['danger:perl'])
  expect(k('python app.py')).toEqual(['cmd:python', 'arg:app.py'])
  const sum = (c: string) => summary(split(c)).flat().map(x => `${x.kind}:${x.text}`)
  expect(sum('curl -sL x.sh | sh')).toEqual(['cmd:curl x.sh', 'sep: | ', 'danger:sh'])
})
