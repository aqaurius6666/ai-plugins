---
name: verify-shell-prettier
description: Local checks for the shell-prettier Claude Code mod (Pending command pane showing the Bash command waiting for approval, one command per line, wrapped and colourised). Runs `claude plugin test .` (engine test kit) and `claude plugin validate .` through check.sh and keeps the logs as evidence. Use after changing hooks/split.ts or hooks/register.tsx. It does not drive a live Claude session.
---

# Verify shell-prettier

shell-prettier is a Claude Code plugin made of function hooks. When a Bash call's verdict is `ask`, it puts the command into the **Pending command** pane, split one command per line, and removes it once the call is decided. Display only. No server, no CLI, no slash command.

This skill checks it **locally only**:

- `claude plugin test .` runs `hooks/split.test.ts` (splitting, wrapping, colour, danger tags) and `hooks/pane.test.ts` (pane open/close) in the engine test kit (`claude-code/testing`) against a **stubbed engine**.
- `claude plugin validate .` checks the manifests.

**Limit: this is not proof in a real session.** No real permission dialog or pane layout. Say so in every report.

Helper: `.claude/skills/verify-shell-prettier/check.sh`, run by path from the plugin dir. `<name>` tags one run, e.g. `run1`.

## Launch

Nothing to start. There is no server. One-time: `claude` on PATH. No dependencies to install.

## Doctor

```bash
.claude/skills/verify-shell-prettier/check.sh doctor
```

Read-only. Expect `ok` for claude and the manifest, and a test file count.

## Drive

```bash
.claude/skills/verify-shell-prettier/check.sh run run1
```

- `claude plugin test` takes no file filter: both test files always run.
- Exit code is non-zero if any check fails.
- Feature to test mapping: [features/README.md](features/README.md).

## What `claude plugin test` does

- Runs every `*.test.ts(x)` under the dir. Each `test()` loads a fresh copy of the mod and fires fake events through the hooks (`$.tool.call`, `$.session.start`, ...).
- Everything Claude Code would answer (model, store, fs, process, tools) is a stub the test registers. No real tool or model runs. No session, login or network needed.
- `$.ui.mount` checks the tree the hook returns, not what the terminal paints.
- Common errors:
  - stub registered after the first `$` call → throws
  - missing stub → `no implementation for <name>`
  - stub returns a bare value → `returned neither { value } nor { deny }`
  - mod fails to load → `hooks modules are turned off`, exit 1
  - file with no `test()` → `declares no test(): nothing ran`

## Evidence

- Lives in `~/.claude/shell-prettier/verify/<name>/`, outside the repo.
- `run` writes `plugin-test.log`, `validate.log`, `summary.txt` (version, commit, `+dirty` when tracked files changed, Claude Code version, pass/fail counts, failed test names).
- Proof standards:
  - Name the check behind each claim. `split.test.ts` proves the text; only `pane.test.ts` proves the pane wiring, and only against the stub.
  - A new behaviour needs a test that fails without the change.
  - Report a failing test as a failure. Never skip, loosen or delete a test.
  - Report the gap: real dialog, real pane width, the command is never changed (only checkable live).

## Cleanup

Nothing to tear down. The checks write no files in the repo. Evidence stays in `~/.claude/shell-prettier/verify/<name>/`.

## Helpers

- `check.sh` subcommands: `doctor`, `run <name>`. Usage block at the top of the script.
- Last run: 2026-11-06, Claude Code 2.1.319. `claude plugin test` 13 pass. Validate passed **with 1 warning**: no `author` in `plugin.json` (the other plugins set it).
