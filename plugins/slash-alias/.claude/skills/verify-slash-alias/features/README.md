# slash-alias feature map

Each file: what the user sees, how they get there, which local check covers it, gotchas. The harness is `check.sh` (engine test kit). None of these files proves behaviour in a live session.

| Feature | File | Covered by |
| --- | --- | --- |
| Alias row in the slash menu, Tab expands | [alias-expand.md](alias-expand.md) | `register.test.ts` |
| Config, `/slash-alias doctor` and `reload` | [config-doctor-reload.md](config-doctor-reload.md) | `register.test.ts` |
