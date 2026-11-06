# Dry-run rules

User rules in `pluginConfigs.blast-radius.options`: a regex per command and a read-only preview to run when it matches (`git clean -fdx` → `git clean -n -fdx`). Output goes to the pane; the line gets `🔍 N dry-runs`.

## Sub-features

- Split chains and pipes into single commands; drop `VAR=x` and `sudo` (`segments`).
- Match each command, fill `$0`-`$9`, split into argv.
- Run the preview in the dir an earlier `cd` left; skip when the `cd` cannot be followed.
- Refuse previews that chain, hold `$VAR`/`$(..)`, or start with a shell or wrapper.
- Config: flat keys, last settings source wins, broken rules reported as `⚠ config: …`.
- Every rule in `examples/rules.ts` loads and leaves look-alikes alone.

## How to get to it (user POV)

Add rules to any `settings.json` under `pluginConfigs.blast-radius.options` (`rules` list plus `<id>.match` / `<id>.preview`). Then Claude runs a matching command that asks for permission.

## Driving it with check.sh

```bash
.claude/skills/verify-blast-radius/check.sh run run1
```

End state: `plugin-test.log` shows the `segments`, `rules` and `examples/rules.ts` suites passing, including `never runs a capture holding $(..) or a shell` and `every example loads`.

## Gotchas

- No `*.test.ts` drives a rule through the hook: the wiring from `tool.check` to the preview run is untested locally.
- `rules.ts` reads both `blast-radius` and `blast-radius@<marketplace>` keys (the user's settings use `blast-radius@aqaurius6666`).
