# Alias row, Tab expands

Type `/a1`, an alias row appears; Tab inserts `/long-namespace:long-command-name ` and the target's own hints continue.

## Sub-features

- Alias row inserts the original name plus a space.
- Typing the canonical name or its parameters adds no alias rows.
- Exact alias wins over longer aliases with the same prefix.
- Existing command names win; collisions and missing targets are omitted (and reported by `doctor`).
- Disabled mod passes other mods' suggestions through unchanged.
- Disabling the target plugin removes its alias without a reload.

## How to get to it (user POV)

Set `alias.a1` in `pluginConfigs.slash-alias.options`, type `/a1`, wait for the row, press Tab, then Enter.

## Driving it with check.sh

```bash
.claude/skills/verify-slash-alias/check.sh run run1
```

End state in `plugin-test.log`: `alias row inserts the original name and a space for native arguments`, `canonical name and parameters produce no alias rows`, `exact alias wins over longer alias prefixes`, `disabled mod returns other mods suggestions unchanged`, `disabling the target plugin removes its alias without reload` pass.

## Gotchas

- Submitting `/a1` without Tab does not run the target (by design).
- Claude Code puts its own suggestions above mod rows; picking the alias row with arrows is live-only behaviour.
