# blast-radius feature map

Each file: what the user sees, how they get there, which local check covers it, gotchas. The harness is `check.sh` (engine test kit). None of these files proves behaviour in a live session.

| Feature | File | Covered by |
| --- | --- | --- |
| rm impact line under the dialog | [rm-line.md](rm-line.md) | `parse.test.ts`, `probe.test.ts`, `pane-hint.test.ts` |
| Dry-run rules from settings | [rules.md](rules.md) | `rules.test.ts` |
| Blast radius pane, auto open/close, `/blast-radius on/off` | [pane.md](pane.md) | `auto-open.test.ts`, `auto-close.test.ts`, `pane-hint.test.ts` |
