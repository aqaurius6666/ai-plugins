# shell-prettier feature map

Each file: what the user sees, how they get there, which local check covers it, gotchas. The harness is `check.sh` (engine test kit). None of these files proves behaviour in a live session.

| Feature | File | Covered by |
| --- | --- | --- |
| Splitting, wrapping, colour and danger tags | [split.md](split.md) | `hooks/split.test.ts` |
| Pending command pane open/close | [pane.md](pane.md) | `hooks/pane.test.ts` |
