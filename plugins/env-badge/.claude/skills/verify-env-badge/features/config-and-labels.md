# Config and label scripts

Options under `pluginConfigs.env-badge.options` (flat dotted keys) add rules and tiers; a `label` script turns raw names into friendly ones.

## Sub-features

- Defaults: rules `aws`, `k8s`; tiers `prod`, `stg`, `other`.
- Dotted keys override one field; `rules`/`bins` replace, not append; extra bins inherit the rule.
- Nested objects dropped; unknown or typo keys reported; bad regex falls back.
- Settings merge user < project < local < flag < policy; `env-badge` and `env-badge@<marketplace>` keys both read.
- Label script: JSON on stdin; plain text or JSON out; sanitized to one line, 60 chars; failures cached, raw name kept.
- `~/` expands in `default` / `label` argv.

## How to get to it (user POV)

Edit `settings.json`, then run `/env-badge reload`. Example scripts: `examples/aws-label.sh`.

## Driving it with check.sh

```bash
.claude/skills/verify-env-badge/check.sh run run1
```

End state: `plugin-test.log` passes `configOf`, `non-flat and unknown values`, `sanitize / parseLabel`, `probe`, `Cache`. For the settings merge through the hook, `plugin-test.log` passes `dotted keys from settings reach the mod, later sources win`.

## Gotchas

- `label.test.ts` stubs the process runner: a real label script with no exec bit is not covered (the README says run it through `sh`).
