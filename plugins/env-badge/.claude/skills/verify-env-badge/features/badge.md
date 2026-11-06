# Badge under Bash rows

A small badge under each Bash tool row naming the target env: red bold `⚠` for prod, yellow for staging, green otherwise.

## Sub-features

- Find targets: split on `&&`, `||`, `;`, `|`, newlines; match the first word against rule `bins` (`hooks/env.ts`).
- Named target from `--profile x`, `--context x`, `VAR=x cmd`, earlier `export VAR=x`.
- Session default: run the rule's `default` command, show `…` then the name with `(default)`; `?` dim when it fails.
- Pin each row to the target it was drawn with; a finished Bash call drops the cached default.
- Folded group (`Ran 3 shell commands`): badges under the count line, one per target. Expanded group: none at group level.
- Known misses: `bash -c`, subshells, heredocs.

## How to get to it (user POV)

Claude runs `kubectl get pods --context prod-eu` or `aws s3 ls`. The badge shows under the Bash row.

## Driving it with check.sh

```bash
.claude/skills/verify-env-badge/check.sh run run1
```

End state: `plugin-test.log` passes `targetsOf`, `Resolver.badges` (`default probe fails: "?" dim, never empty`, `forgetDefaults…`). `plugin-test.log` passes `named prod profile: red bold badge on every surface`, `session default resolves after the probe and redraws`, `folded group…`, `expanded group…`.

## Gotchas

- The stub draws rows; real Claude Code row layout can change between versions. The README says only the terminal was verified live.
- `README's known misses` specs assert the misses on purpose. Do not "fix" them by weakening the spec.
