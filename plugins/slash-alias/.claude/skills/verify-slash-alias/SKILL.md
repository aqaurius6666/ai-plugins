---
name: verify-slash-alias
description: Local checks for the slash-alias Claude Code mod (short slash aliases expanded with Tab via prompt.autocomplete, /slash-alias doctor|reload). Runs `claude plugin test .` (engine test kit) and `claude plugin validate .` through check.sh and keeps the logs as evidence. Use after changing hooks/*.ts. It does not drive a live Claude session.
---

# Verify slash-alias

slash-alias is a Claude Code plugin made of function hooks. Typing an alias like `/a1` offers a row in the slash menu; Tab replaces it with `/long-namespace:long-command-name `. It also adds `/slash-alias doctor|reload`. No server, no CLI.

This skill checks it **locally only**:

- `claude plugin test .` runs `tests/register.test.ts` in the engine test kit (`claude-code/testing`): autocomplete rows, collisions, reload, precedence against a **stubbed engine**.
- `claude plugin validate .` checks the manifests.

**Limit: this is not proof in a real session.** No real slash menu, no Tab key, no ordering against Claude Code's own suggestions. Say so in every report.

Helper: `.claude/skills/verify-slash-alias/check.sh`, run by path from the plugin dir. `<name>` tags one run, e.g. `run1`.

## Launch

Nothing to start. There is no server. One-time: `claude` on PATH. No dependencies to install.

## Doctor

```bash
.claude/skills/verify-slash-alias/check.sh doctor
```

Read-only. Expect `ok` for claude and the manifest, and a test file count.

## Drive

```bash
.claude/skills/verify-slash-alias/check.sh run run1
```

- `claude plugin test` takes no file filter.
- The README also suggests `claude plugin validate . --strict`; `check.sh` runs plain validate. Run `--strict` by hand when touching the manifest.
- Exit code is non-zero if any check fails.
- Feature to test mapping: [features/README.md](features/README.md).

## What `claude plugin test` does

- Runs every `*.test.ts(x)` under the dir. Each `test()` loads a fresh copy of the mod and fires fake events through the hooks (`$.command.run`, `$.prompt.submit`, `$.session.start`, ...).
- Everything Claude Code would answer (model, store, fs, process, tools) is a stub the test registers. No real tool or model runs. No session, login or network needed.
- Common errors:
  - stub registered after the first `$` call → throws
  - missing stub → `no implementation for <name>`
  - stub returns a bare value → `returned neither { value } nor { deny }`
  - mod fails to load → `hooks modules are turned off`, exit 1
  - file with no `test()` → `declares no test(): nothing ran`

## Evidence

- Lives in `~/.claude/slash-alias/verify/<name>/`, outside the repo.
- `run` writes `plugin-test.log`, `validate.log`, `summary.txt` (version, commit, `+dirty` when tracked files changed, Claude Code version, pass/fail counts, failed test names).
- Proof standards:
  - Name the check behind each claim; all hook behaviour is in `register.test.ts`, against the stub.
  - A new behaviour needs a test that fails without the change.
  - Report a failing test as a failure. Never skip, loosen or delete a test.
  - Report the gap: real menu ordering, Tab handling, the target's own argument hints.

## Cleanup

Nothing to tear down. The checks write no files in the repo. Evidence stays in `~/.claude/slash-alias/verify/<name>/`.

## Helpers

- `check.sh` subcommands: `doctor`, `run <name>`. Usage block at the top of the script.
- Last run: 2026-11-06, Claude Code 2.1.319. `claude plugin test` 9 pass. Validate passed.
