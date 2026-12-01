# codemode-preview

Shows the Code Mode script waiting for your approval: the script Claude wants to run through the `REPL` tool, JavaScript highlighted, with line numbers.

- Keywords, strings, numbers and comments in their own colours.
- A capitalised call such as `Bash(…)`, or an `mcp__server__tool(…)` call, stands out: likely a tool the script calls. It is a guess from the text, not a list of what will run.
- With [shell-center](../shell-center) running, the script is a section **pinned at the top** of its pane. It stays there until the script ends, so when the script's own Bash call asks for approval, shell-prettier and blast-radius draw that command beneath it.
- Without shell-center, or with shell-center's `sections` leaving it out, it opens a pane of its own ("Pending script").

## Install

```
/plugin install codemode-preview --marketplace aqaurius6666/ai-plugins
```

Function hooks must be on: `export CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1`. shell-center 1.1 or later is needed for the hub section; an older shell-center lists no script, so nothing is drawn there.

## Limits

- Display only: a tokenizer, not a parser. A template literal is one string, `${…}` included; a `/` is read as a regex or a division from the token before it.
- The pane follows the call's approval and run, not each line: what the script does while it runs is not shown.

## Develop

```bash
claude plugin test .
claude plugin validate .
```
