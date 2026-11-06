---
name: verify-who-approved
description: Local checks for the who-approved Claude Code mod (one JSONL line per tool call naming who approved it: hook, settings rule, classifier, user, core). Runs `claude plugin test .` (engine test kit, every test) and `claude plugin validate .` through check.sh and keeps the logs as evidence. Use after changing hooks/who-approved.ts or hooks/config.ts. It does not drive a live Claude session.
---

# Verify who-approved

who-approved is a Claude Code plugin made of function hooks. For every tool call it appends one line to `~/.claude/.log/who-approved/<project>/approvals.jsonl` with `event: approval:<decided_by>:<outcome>`. Its only user surface is that file (plus toasts on config or write errors).

This skill checks it **locally only**:

- `claude plugin test .` runs every `tests/*.test.ts`: pure logic (`config.test.ts`: options, log dir, tool filters) and hook tests (`who-approved.test.ts`: attribution and the written line), all against a **stubbed engine**.
- `claude plugin validate .` checks the manifests.

**Limit: this is not proof in a real session.** The real verdict sources (classifier, `PermissionDenied` classic event, managed-org hook skipping) are stubbed. Say so in every report.

Helper: `.claude/skills/verify-who-approved/check.sh`, run by path from the plugin dir. `<name>` tags one run, e.g. `run1`.

## Launch

Nothing to start. There is no server. One-time: `claude` on PATH. No dependencies to install.

## Doctor

```bash
.claude/skills/verify-who-approved/check.sh doctor
```

Read-only. Expect `ok` for claude and the manifest, and a test file count (2 today).

## Drive

```bash
.claude/skills/verify-who-approved/check.sh run run1
```

- `claude plugin test` takes no file filter: one feature means reading its test names in `plugin-test.log`.
- Exit code is non-zero if either check fails. `summary.txt` lists each `(fail)` line.
- Feature to test mapping: [features/README.md](features/README.md).

## What `claude plugin test` does

- Runs every `*.test.ts(x)` under the dir. Each `test()` loads a fresh copy of the mod and fires fake events through the hooks (`$.tool.call`, `$.session.start`, `$.classic.*`, ...).
- Everything Claude Code would answer (model, store, fs, process, tools) is a stub the test registers. No real tool or model runs. No session, login or network needed.
- Imports only code files (`.ts`, `.tsx`, `.js`, ...), never `.json`.
- Common errors:
  - stub registered after the first `$` call → throws
  - missing stub → `no implementation for <name>`
  - stub returns a bare value → `returned neither { value } nor { deny }`
  - mod fails to load → `hooks modules are turned off`, exit 1
  - file with no `test()` → `declares no test(): nothing ran`

## Evidence

- Lives in `~/.claude/who-approved/verify/<name>/`, outside the repo.
- `run` writes `plugin-test.log`, `validate.log`, `summary.txt` (version, commit, `+dirty` when tracked files changed, Claude Code version, pass/fail counts, failed test names).
- Proof standards:
  - Name the test behind each claim. The side effect here is the JSONL line: a claim about the log needs a test that asserts the written line (the `tee` call captured by the `process.run` stub), not only a config test.
  - A new behaviour needs a test that fails without the change.
  - Report a failing test as a failure. Never skip, loosen or delete a test.
  - Report the gap: real classifier vs user attribution, managed-org skipped hooks.

## Cleanup

Nothing to tear down. The tests stub `process.run`, so the `tee` that writes the log never runs and nothing lands in the real log. Evidence stays in `~/.claude/who-approved/verify/<name>/`.

## Helpers

- `check.sh` subcommands: `doctor`, `run <name>`. Usage block at the top of the script.
- Last run: 2026-11-06, Claude Code 2.1.319. 18 pass. Validate passed.
