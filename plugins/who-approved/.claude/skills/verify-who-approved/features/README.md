# who-approved feature map

Each file: what the user sees, how they get there, which local check covers it, gotchas. The harness is `check.sh` (engine test kit). None of these files proves behaviour in a live session.

| Feature | File | Covered by |
| --- | --- | --- |
| Approval line per tool call, `decided_by` attribution | [approval-log.md](approval-log.md) | `who-approved.test.ts` |
| Log location (`logDir`, `CLAUDE_CONFIG_DIR`, project slug) | [log-location.md](log-location.md) | `config.test.ts`, `who-approved.test.ts` |
| Config: `inputMax`, tool filters, source precedence | [config.md](config.md) | `config.test.ts`, `who-approved.test.ts` |
