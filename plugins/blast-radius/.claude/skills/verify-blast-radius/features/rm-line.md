# rm impact line

One line under a Bash permission dialog that has an `rm`: `💥 rm -r: ⚠ 2 not in git · 2 files · 4 KB`.

## Sub-features

- Parse `rm` targets: flags, quotes, escapes, one-level globs, `cd X && rm Y`, `sudo`, redirects (`hooks/parse.ts`).
- `$VAR`, `$(..)`, `xargs rm` reported as unresolved, never expanded.
- Probe targets: file count, size, not-in-git count, gitignored part (`hooks/probe.ts`).
- Danger flags: `/`, `$HOME`, the project, `.git` history.
- Format the line, worst news first (`hooks/format.ts`).
- Notice points at the pane, or ends `details: /blast-radius` when the pane cannot be placed.

## How to get to it (user POV)

Claude runs a Bash command with `rm` that **asks** for permission (not allowed by a rule or auto mode). The line appears under the dialog while it is open.

## Driving it with check.sh

```bash
.claude/skills/verify-blast-radius/check.sh run run1
```

End state: `plugin-test.log` shows `parse` and `probe` suites passing (e.g. `dir in a repo: counts unsaved, tracked, ignored`, `danger flags`, `never expands $VAR or $(..)`). In `plugin-test.log`, both `pane-hint.test.ts` cases pass (`notice points at the pane…`, `notice hints /blast-radius…`).

## Gotchas

- `probe.test.ts` uses a fake host (the kit has no process): real `git`, `du`, `find` output formats are not covered.
- No check covers "the line only appears on `ask`": in a live session with auto mode, `rm` goes to the classifier and no line shows. The user's settings run in auto mode with `Bash(rm *)` in `ask`.
