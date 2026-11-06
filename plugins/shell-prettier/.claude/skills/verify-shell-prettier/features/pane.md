# Pending command pane

Pane titled `Pending command`. Opens when a Bash call's verdict is `ask`, drops the command once the call is decided or has run.

## Sub-features

- `tool.check` on Bash with verdict `ask` → command stored in `shell-prettier.pending`, pane opens.
- `tool.call` on Bash settles → command removed, pane closes when empty.
- The real command is never changed.

## How to get to it (user POV)

Any Bash call that raises a permission dialog. Nothing to type.

## Driving it with check.sh

```bash
.claude/skills/verify-shell-prettier/check.sh run run1
```

End state in `plugin-test.log`: `pane opens on ask and closes once the call is decided` passes.

## Gotchas

- In auto mode, `ask` calls go to the classifier and may never open a dialog; the pane then never opens live. The stub forces `ask`.
- Validate notes both hooks are "gating hook with .catch": an error in the pane code must not change the verdict. No test injects such an error.
