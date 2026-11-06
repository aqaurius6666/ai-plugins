# Approval line per tool call

One JSONL line per tool call: `{"event":"approval:settings_rule:ran","tool":"Bash","normalized_command":"bun test","rule":"Bash(bun test:*)",...}`.

## Sub-features

- `decided_by`: `hook`, `settings_rule`, `classifier`, `user`, `core`, `user_or_classifier`, `unknown`.
- `outcome`: `ran` or `denied`; a tool that ran and failed is still `ran`, with no `deny` text.
- Classifier denials joined by `tool_use_id`.
- User "No" detected by its fixed message.
- Write failure → toast, line missing.

## How to get to it (user POV)

Use Claude Code normally, then read `~/.claude/.log/who-approved/<project>/approvals.jsonl` (e.g. `tail -f … | jq -c .`).

## Driving it with check.sh

```bash
.claude/skills/verify-who-approved/check.sh run run1
```

End state in `plugin-test.log`: `decided_by attribution`, `writes one approval line per call`, `classifier deny is attributed by tool_use_id`, `a tool that ran and failed is ran, with no deny text` pass.

## Gotchas

- Classifier vs user is inferred from the permission mode at session start (README "Accuracy"). The stub sets the mode directly, so a live mode switch (Shift+Tab) is not covered.
- Managed orgs can skip the classic hooks; no local test simulates that.
