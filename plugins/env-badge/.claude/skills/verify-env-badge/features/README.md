# env-badge feature map

Each file: what the user sees, how they get there, which local check covers it, gotchas. The harness is `check.sh` (engine test kit). None of these files proves behaviour in a live session.

| Feature | File | Covered by |
| --- | --- | --- |
| Badge under Bash rows (named target, session default, tiers, folded groups) | [badge.md](badge.md) | `env.test.ts`, `badge.test.ts`, `register.test.tsx` |
| Config and label scripts | [config-and-labels.md](config-and-labels.md) | `config.test.ts`, `label.test.ts`, `register.test.tsx` |
| `/env-badge test`, `doctor`, `reload` | [commands.md](commands.md) | `register.test.tsx` |
