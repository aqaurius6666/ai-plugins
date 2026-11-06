# Splitting, wrapping, colour

The pending command shown one command per line, long parts wrapped one flag per line, coloured, risky parts tagged.

## Sub-features

- Split at top-level `;`, `&&`, `||`, `|`, newlines; the separator starts each line.
- No split inside quotes, backticks, `( )` / `$( )`, or after `\` (`find -exec … \;` stays whole).
- Wrap parts over 80 chars: command first, then one flag (with its value) per line; `--flag=value`, `$( )`, quoted spaces kept whole.
- Colour: command, flags, strings, redirects.
- Summary line: names and redirect target joined by separators.
- Danger tags: `env`, `rm` by path, shell rc files, secrets, `chmod`, `mv`, a shell fed by a pipe.

## How to get to it (user POV)

Claude runs a long chained Bash command that asks for permission. The Pending command pane shows it split.

## Driving it with check.sh

```bash
.claude/skills/verify-shell-prettier/check.sh run run1
```

End state in `plugin-test.log`: the 12 `split.test.ts` cases pass, e.g. `splits ; && || and pipes`, `keeps escaped \;`, `wrap puts each flag and its value on a line`, `danger: env, rm by path, shell rc files and secrets`.

## Gotchas

- Heredocs and comments are not understood (README); no test asserts either way.
