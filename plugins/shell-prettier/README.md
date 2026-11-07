# shell-prettier

A pane that shows the Bash command waiting for your approval, one command per line.

Why: the desktop permission prompt shows a long `;`-joined command as one wrapped line.

How it works:

- `tool.check` on Bash: when the verdict is `ask`, the command goes into the pane and the pane opens.
- `tool.call` on Bash: when the call is decided or has run, the command leaves the pane.
- Display only. The real command is never changed.

Splitting (`hooks/split.ts`):

- Splits at top-level `;`, `&&`, `||`, `|` and newlines. The separator starts each line.
- Does not split inside `'...'`, `"..."`, backticks, `( )` / `$( )`, or after `\` (so `find -exec ... \;` stays whole).
- A part longer than 80 chars is wrapped: the command first, then one flag (with its value) or argument per line. `-exec ... \;` stays on one line. A flag takes the next token as its value when that token is not a flag, so `grep -r pattern dir` shows `-r pattern` together.
- Not understood: heredocs, comments.

## Install

```
/plugin install shell-prettier --marketplace aqaurius6666/ai-plugins
```

Check:

```bash
claude plugin test .
claude plugin validate .
```
