# codemode-preview

Shows the Code Mode script that is running when one of its calls asks for your approval: the script Claude runs through the `REPL` tool (shown as `Code(…)`), JavaScript highlighted, with line numbers.

Claude Code runs a script without asking (outside auto mode); each shell command or file write the script makes asks on its own. So the script is shown when such a call asks, next to that call.

- Keywords, strings, numbers and comments in their own colours.
- A shell call `` $`…` ``, or an `mcp__server__tool(…)` call, stands out: a tool the script calls. It is read from the text, not a list of what will run.
- With [shell-center](../shell-center) running, the script is a section **pinned at the top** of its pane, and shell-prettier and blast-radius draw the asking command beneath it. It stays until the script ends.
- Without shell-center, or with shell-center's `sections` leaving it out, it opens a pane of its own ("Pending script") when any call asks while a script runs.

## Install

```
/plugin install codemode-preview --marketplace aqaurius6666/ai-plugins
```

Function hooks must be on: `export CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1`. shell-center 1.1 or later is needed for the hub section; an older shell-center lists no script, so nothing is drawn there.

## Limits

- Display only: a tokenizer, not a parser. A template literal is one string, `${…}` included; a `/` is read as a regex or a division from the token before it.
- shell-center opens its pane only for a Bash ask. A call of another kind that asks (a file write) opens this plugin's own pane only without shell-center.
- What the script does while it runs is not shown, line by line or call by call.

## Develop

```bash
claude plugin test .
claude plugin validate .
```
