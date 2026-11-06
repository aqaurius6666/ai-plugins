# Config, doctor, reload

`alias.<name>` options map short names to commands. `/slash-alias doctor` lists aliases and errors; `/slash-alias reload` applies settings edits.

## Sub-features

- Flat `alias.<name>` keys; `"enabled": false` turns aliases off.
- Settings merge per alias: user < project < local < flag < policy; `slash-alias` and `slash-alias@<marketplace>` keys both read.
- Invalid names, targets and alias chains fail with a clear error.
- `reload` re-reads config without registering alias commands.

## How to get to it (user POV)

Edit `settings.json`, run `/slash-alias reload`, then `/slash-alias doctor`.

## Driving it with check.sh

```bash
.claude/skills/verify-slash-alias/check.sh run run1
```

End state in `plugin-test.log`: `existing command collisions and missing targets are reported and omitted`, `reload reads edited configuration without registering alias commands`, `invalid names, targets and chains fail clearly`, `settings precedence merges aliases from qualified plugin configs and flat keys` pass.

## Gotchas

- Nested objects in options are rejected by Claude Code itself; keep keys flat.
