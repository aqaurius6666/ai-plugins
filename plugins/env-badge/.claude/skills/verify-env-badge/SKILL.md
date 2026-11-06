---
name: verify-env-badge
description: Local checks for the env-badge Claude Code mod (AWS / Kubernetes target badge under each Bash tool row, label scripts, /env-badge test|doctor|reload). Runs `claude plugin test .` (engine test kit, every test) and `claude plugin validate .` through check.sh and keeps the logs as evidence. Use after changing hooks/*.ts or hooks/register.tsx. It does not drive a live Claude session.
---

# Verify env-badge

env-badge is a Claude Code plugin made of function hooks. It draws a badge (`⚠ k8s: prod-eu`, `aws: sandbox (default)`) under each Bash tool row and adds `/env-badge test|doctor|reload`. It has no server and no CLI.

This skill checks it **locally only**:

- `claude plugin test .` runs every `tests/*.test.ts(x)`: pure logic (`config`, `env`, `label`, `badge`) and hook tests (`register.test.tsx`: rows, redraws, commands), all against a **stubbed engine**.
- `claude plugin validate .` checks the manifests.

**Limit: this is not proof in a real session.** No real terminal rows, no Desktop, no real `kubectl`/`aws`. Say so in every report.

Helper: `.claude/skills/verify-env-badge/check.sh`, run by path from the plugin dir. `<name>` tags one run, e.g. `run1`.

## Launch

Nothing to start. There is no server. One-time: `claude` on PATH. No dependencies to install.

## Doctor

```bash
.claude/skills/verify-env-badge/check.sh doctor
```

Read-only. Expect `ok` for claude and the manifest, and a test file count (5 today).

## Drive

```bash
.claude/skills/verify-env-badge/check.sh run run1
```

- `claude plugin test` takes no file filter: one feature means reading its test names in `plugin-test.log`.
- Exit code is non-zero if either check fails. `summary.txt` lists each `(fail)` line.
- Feature to test mapping: [features/README.md](features/README.md).

## What `claude plugin test` does

- Runs every `*.test.ts(x)` under the dir. Each `test()` loads a fresh copy of the mod and fires fake events through the hooks (`$.tool.call`, `$.command.run`, `$.session.start`, ...).
- Everything Claude Code would answer (model, store, fs, process, tools) is a stub the test registers. No real tool or model runs. No session, login or network needed.
- Imports only code files (`.ts`, `.tsx`, `.js`, ...), never `.json`.
- `$.ui.mount` checks the tree the hook returns, not what the terminal paints.
- Common errors:
  - stub registered after the first `$` call → throws
  - missing stub → `no implementation for <name>`
  - stub returns a bare value → `returned neither { value } nor { deny }`
  - mod fails to load → `hooks modules are turned off`, exit 1
  - file with no `test()` → `declares no test(): nothing ran`

## Evidence

- Lives in `~/.claude/env-badge/verify/<name>/`, outside the repo.
- `run` writes `plugin-test.log`, `validate.log`, `summary.txt` (version, commit, `+dirty` when tracked files changed, Claude Code version, pass/fail counts, failed test names).
- Proof standards:
  - Name the test behind each claim. A pure test proves the logic; only `register.test.tsx` proves the hook wiring, and only against the stub.
  - A new behaviour needs a test that fails without the change.
  - Report a failing test as a failure. Never skip, loosen or delete a test.
  - Report the gap: real row layout, Desktop, VS Code, real `kubectl config current-context`.

## Cleanup

Nothing to tear down. The checks write no files in the repo. Evidence stays in `~/.claude/env-badge/verify/<name>/`.

## Helpers

- `check.sh` subcommands: `doctor`, `run <name>`. Usage block at the top of the script.
- Last run: 2026-11-06, Claude Code 2.1.319. 78 pass. Validate passed.
