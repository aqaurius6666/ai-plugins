# Log location

The log goes to `<logDir>/<project>/approvals.jsonl`. Default `logDir` is `~/.claude/.log/who-approved`, where `~/.claude` is `$CLAUDE_CONFIG_DIR` when set.

## Sub-features

- `logDir` option wins; `~` expanded; trailing slash dropped.
- Else under the Claude config dir (`CLAUDE_CONFIG_DIR` honoured).
- `<project>` slug: the transcript's project dir, or cwd with non-alphanumerics as `-`.
- No HOME and no `logDir` → toast `log dir unknown`.

## How to get to it (user POV)

Look for the file under `~/.claude/.log/who-approved/` (on this machine `CLAUDE_CONFIG_DIR` is `~/.claude-personal`, so the real log is under `~/.claude-personal/.log/who-approved/`).

## Driving it with check.sh

```bash
.claude/skills/verify-who-approved/check.sh run run1
```

End state: `plugin-test.log` passes `logRoot` (`logDir wins`, `else under the claude config dir`) and `expands ~ and drops a trailing slash`. `plugin-test.log` passes `follows CLAUDE_CONFIG_DIR` and `slug is the transcript project dir, or cwd with non-alphanumerics as -`.

## Gotchas

- Project and local settings can move the log (README warning). Not a bug; mention it when reporting a "missing" log.
