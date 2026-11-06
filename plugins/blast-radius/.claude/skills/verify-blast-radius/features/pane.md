# Blast radius pane

Side pane with per-path details and full dry-run output. Opens with the dialog, closes once it is answered. `/blast-radius` opens it by hand; `off` / `on` stop / resume auto-open.

## Sub-features

- Auto-open on a prompt with `rm` or a rule match (terminal 144+ columns; 110 after a manual open).
- Auto-close when the prompt is answered (`tool.call` settles).
- `/blast-radius`: open, shows the last previewed command, stays open.
- `/blast-radius off`: close and stop auto-open (kept in `$.store`); `on` undoes it.
- Empty state: `Nothing yet: opens when a permission prompt has an rm or matches a rule.`

## How to get to it (user POV)

Type `/blast-radius` in a session, or trigger an `rm` permission dialog in a wide terminal.

## Driving it with check.sh

```bash
.claude/skills/verify-blast-radius/check.sh run run1
```

End state in `plugin-test.log`: `/blast-radius off closes the pane and stops auto-open, on resumes it` passes, and `pane opened for a prompt closes when the prompt is answered` passes.

## Gotchas

- **Known failure (2026-11-06):** `tests/auto-close.test.ts` fails with `Expected: ["open", "close"]  Received: []`. The pane never opened in the stub. Not yet diagnosed: either the hook or the test is stale. Report it; do not mark the pane verified until it passes.
- **Live name clash:** with pstack installed, session start throws `"/blast-radius" refused: it is the plugin's /pstack:blast-radius`, so `/blast-radius` is not registered. The stub has no pstack, so local checks cannot see this.
- Width rules (144 / 110 columns) are not covered by any local check.
