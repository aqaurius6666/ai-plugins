# claude-shell-prettier

A pane that shows the Bash command waiting for your approval, one command per line.

Why: the desktop permission prompt shows a long `;`-joined command as one wrapped line.

How it works:

- `tool.check` on Bash: when the verdict is `ask`, the command goes into the pane and the pane opens.
- `tool.call` on Bash: when the call is decided or has run, the command leaves the pane.
- Display only. The real command is never changed.

Splitting (`hooks/split.ts`):

- Splits at top-level `;`, `&&`, `||`, `|` and newlines. The separator starts each line.
- Does not split inside `'...'`, `"..."`, backticks, `( )` / `$( )`, or after `\` (so `find -exec ... \;` stays whole).
- Not understood: heredocs, comments. The original command is shown below the split view.

Check:

```bash
claude plugin test .
claude plugin validate .
```
