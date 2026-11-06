# Config

Options under `pluginConfigs.who-approved.options`: `logDir`, `inputMax`, `includeTools`, `excludeTools`. Read once per session.

## Sub-features

- Both `who-approved` and `who-approved@<marketplace>` keys read; other plugins ignored.
- Sources merge user → project → local → flag → policy; last wins per key.
- `inputMax` (default 400; `0` keeps no command text).
- Tool filters: exact names, `*` matches any run of characters, other regex chars literal; `excludeTools` applied after `includeTools`.
- Bad values → toast, default used.

## How to get to it (user POV)

Edit `settings.json`, then restart Claude Code (no reload command).

## Driving it with check.sh

```bash
.claude/skills/verify-who-approved/check.sh run run1
```

End state: `plugin-test.log` passes `optionsOf`, `configOf`, `tool filter`. For merge through the hook, `plugin-test.log` passes `later sources win: local over project over user`.

## Gotchas

- Config is read once per session: a live check after a settings edit needs a restart.
