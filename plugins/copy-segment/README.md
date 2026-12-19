# copy-segment

Copy one table or one code block from an assistant reply, not the whole reply. Under each reply that has a table or a fenced code block, the mod adds a row of buttons:

```
copy: [table 1] [code 1 (bash)] [code 2]
```

Press a button and only that segment goes to the clipboard, through the engine's own copy (`$.ui.copy`):

- A table is copied as raw markdown (header, separator and rows).
- A fenced code block is copied as its source, without the fence lines.

A reply with no table and no code block gets no row. Summary messages get no row.

## Install

In Claude Code:

```
/plugin install copy-segment --marketplace aqaurius6666/ai-plugins
```

The other mods in this repo need function hooks on. If no buttons appear, start Claude Code with them:

```sh
CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 claude
```

## Limits

- Only markdown tables and fenced code blocks (``` or ~~~) are detected. Indented code blocks, lists and quotes are not.
- The buttons sit under the reply, not next to each block.
- A mouse press needs a terminal in mouse/fullscreen mode. Otherwise use the keyboard to reach a button.
- The test stubs `ui.copy`. The real clipboard path is checked by hand only.

## Test

```sh
cd plugins/copy-segment && claude plugin test .
```
