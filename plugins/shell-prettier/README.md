# shell-prettier

A pane that shows the Bash command waiting for your approval, one command per line.

![shell-prettier demo: a long chained command waits for approval, the side pane shows it one command per line with rm and the piped bash in red, then a long find splits one flag per line](https://github.com/aqaurius6666/ai-plugins/blob/assets/shell-prettier/demo.gif?raw=true)

Why: the desktop permission prompt shows a long `;`-joined command as one wrapped line.

How it works:

- `tool.check` on Bash: when the verdict is `ask`, the command goes into the pane and the pane opens.
- `tool.call` on Bash: when the call is decided or has run, the command leaves the pane.
- Display only. The real command is never changed.
- With [shell-center](../shell-center) installed, the command is drawn as a **shell-prettier** section of its pane (summary, a blank line, one part per line) and this pane does not open: one pane per prompt for every plugin that joins it. Without it, this pane works on its own. If shell-center's `sections` setting does not list `shell-prettier`, this pane opens as without the hub.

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

The demo GIF and its source live on the [`assets`](https://github.com/aqaurius6666/ai-plugins/tree/assets/shell-prettier) branch. Run `node sync.mjs` there after changing `hooks/split.ts`, then `npm i --no-save playwright gifenc pngjs && node record.mjs` (JetBrains Mono and Instrument Sans must be installed locally).