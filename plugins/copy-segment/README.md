# copy-segment

Copy one table, code block or quote from an assistant reply, not the whole reply. Under each reply that has a table, a fenced code block or a blockquote, the mod adds a row of buttons:

```
copy: [table 1] [code 1 (bash)] [code 2] [quote 1]
```

Press a button and only that segment goes to the clipboard, through the engine's own copy (`$.ui.copy`):

- A table is copied as raw markdown (header, separator and rows).
- A fenced code block is copied as its source, without the fence lines.
- A blockquote is copied without its `> ` markers, ready to paste as a message. Other markdown inside it, such as backticks, stays.

A reply with no table, code block or quote gets no row. Summary messages get no row.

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

- Only markdown tables, fenced code blocks (``` or ~~~) and blockquotes are detected. Indented code blocks and lists are not.
- Every line of a quote must start with `>`. A table or code block inside a quote is copied with the quote and gets no button of its own.
- The buttons sit under the reply, not next to each block.
- A mouse press needs a terminal in mouse/fullscreen mode. Otherwise use the keyboard to reach a button.
- The test stubs `ui.copy`. The real clipboard path is checked by hand only.

## Test

```sh
cd plugins/copy-segment && claude plugin test .
```
