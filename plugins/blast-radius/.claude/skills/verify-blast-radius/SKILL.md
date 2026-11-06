---
name: verify-blast-radius
description: Local checks for the blast-radius Claude Code mod (rm impact line under Bash permission dialogs, dry-run rules, the Blast radius pane). Runs `claude plugin test .` (engine test kit, every test) and `claude plugin validate .` through check.sh and keeps the logs as evidence. Use after changing hooks/*.ts, hooks/register.tsx or examples/rules.ts. It does not drive a live Claude session.
---

# Verify blast-radius

blast-radius is a Claude Code plugin made of function hooks: a `tool.check` hook on Bash that measures `rm` targets and runs rule dry-runs when a permission dialog opens, plus the **Blast radius** pane and `/blast-radius [on|off]`. It has no server and no CLI.

This skill checks it **locally only**:

- `claude plugin test .` runs every `tests/*.test.ts`: pure logic (`parse`, `probe`, `rules`) and hook tests (`auto-open`, `auto-close`, `pane-hint`), all against a **stubbed engine**.
- `claude plugin validate .` checks the manifests.

**Limit: this is not proof in a real session.** No real permission dialog, no real terminal width, no other plugins. Say so in every report.

Helper: `.claude/skills/verify-blast-radius/check.sh`, run by path from the plugin dir. `<name>` tags one run, e.g. `run1`.

## Launch

Nothing to start. There is no server. One-time: `claude` on PATH. No dependencies to install.

## Doctor

```bash
.claude/skills/verify-blast-radius/check.sh doctor
```

Read-only. Expect `ok` for claude and the manifest, and a test file count (6 today). Run it first when a check fails in a strange way.

## Drive

```bash
.claude/skills/verify-blast-radius/check.sh run run1
```

- `claude plugin test` takes no file filter: one feature means reading its test names in `plugin-test.log`.
- Exit code is non-zero if either check fails. `summary.txt` lists each `(fail)` line.
- Feature to test mapping: [features/README.md](features/README.md).

## What `claude plugin test` does

- Runs every `*.test.ts(x)` under the dir. Each `test()` loads a fresh copy of the mod and fires fake events through the hooks (`$.tool.call`, `$.command.run`, `$.session.start`, ...).
- Everything Claude Code would answer (model, store, fs, process, tools) is a stub the test registers. No real tool or model runs. No session, login or network needed.
- Imports only code files (`.ts`, `.tsx`, `.js`, ...). That is why the example rules live in `examples/rules.ts`, not `.json`.
- `$.ui.mount` checks the tree the hook returns, not what the terminal paints.
- Common errors:
  - stub registered after the first `$` call → throws
  - missing stub → `no implementation for <name>`
  - stub returns a bare value → `returned neither { value } nor { deny }`
  - mod fails to load → `hooks modules are turned off`, exit 1
  - file with no `test()` → `declares no test(): nothing ran`
  - import of a non-code file → `(fail) the file did not load … is not named like code`

## Evidence

- Lives in `~/.claude/blast-radius/verify/<name>/`, outside the repo.
- `run` writes `plugin-test.log`, `validate.log` and `summary.txt` (version, commit, `+dirty` when tracked files changed, Claude Code version, pass/fail counts, failed test names).
- Proof standards:
  - Name the test behind each claim. A pure test proves the logic; only a hook test proves the wiring, and only against the stub.
  - A new behaviour needs a test that fails without the change. A green run on untouched tests proves nothing new.
  - Report a failing test as a failure. Never skip, loosen or delete a test to make the run green.
  - Report the gap: what a real session could still break (dialog layout, width, other mods).

## Cleanup

Nothing to tear down: no process, no scratch dir. The checks write no files in the repo. Evidence stays in `~/.claude/blast-radius/verify/<name>/`; delete it only when the user asks.

## Helpers

- `check.sh` subcommands: `doctor`, `run <name>`. Usage block at the top of the script.
- Last run: 2026-11-06, Claude Code 2.1.319. 46 pass, **1 fail** (`tests/auto-close.test.ts`, see [features/pane.md](features/pane.md)). Validate passed.
