# /env-badge commands

`/env-badge test <cmd>` previews a badge, `doctor` shows effective config, caches and Bash rows seen per surface, `reload` applies settings edits.

## Sub-features

- `test`: explains which rule matched and the badge, or `no rule matches`.
- `doctor`: effective config, unknown keys, caches, `Bash rows seen` per surface (`desktop=N (badged M)`).
- `reload`: re-read settings, clear caches, redraw.

## How to get to it (user POV)

Type `/env-badge test kubectl get pods`, `/env-badge doctor` or `/env-badge reload` in a session.

## Driving it with check.sh

```bash
.claude/skills/verify-env-badge/check.sh run run1
```

End state in `plugin-test.log`: `/env-badge test explains a command` and `/env-badge doctor counts Bash rows per surface` pass.

## Gotchas

- No test drives `/env-badge reload`. Its effect (settings re-read) is only covered indirectly by `config.test.ts`.
- A name clash with another plugin's skill or command (as seen for `/blast-radius` with pstack) would only show in a live session.
