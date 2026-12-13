# statusline

A two-line status line under the prompt, and a one-line row for each subagent. It is a native Claude Code mod: it reads the numbers from the engine, so there is no shell script, no keychain lookup and no `curl` to the usage API.

```
aqaurius6666 [opus-5-5] ctx: 42% | 5h: 23% (2h30m) | 7d: 61% (Fri9:00AM)
main | +2 subs | ~$2.00/hr
```

Subagent rows:

```
Explore the repo [haiku-5-5] running ctx:25% 50k tok 3m
```

## Install

In Claude Code:

```
/plugin install statusline --marketplace aqaurius6666/ai-plugins
```

statusline uses function hooks, so start Claude Code with them turned on:

```sh
CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 claude
```

Remove any `statusLine` and `subagentStatusLine` entries from `settings.json`. The mod replaces the text of the status line, so an old script would only be overwritten.

## Row 1

`project [model] ctx: N% | 5h: N% (time left) | 7d: N% (reset day)`

- Context fill is green below 20% and red from 80%.
- The 5h and 7d windows show on a subscription. On an API key they are absent, and the row ends with the session cost instead (`~$1.2345`).
- The cost is the engine's own estimate, not your bill.

## Row 2

`branch | +N subs | ~$X/hr`

- `+N subs` is the number of subagents running now.
- `~$X/hr` is the estimated session cost divided by the session's age. It shows after the first minute.
- A part with nothing to show is left out, so row 2 can be empty outside a git repo.

## Limits

- The status line row is drawn on the terminal surface only. Subagent rows are drawn on every surface.
