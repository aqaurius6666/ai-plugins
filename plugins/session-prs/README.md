# session-prs

Tracks every pull request created in this Claude Code session, across repos.

- **Capture**: any `https://github.com/<owner>/<repo>/pull/<n>` URL printed by a Bash command is recorded, whichever command printed it.
- **Band** above the prompt: only PRs still in play (open, draft, or not checked yet); merged and closed PRs are left out and stay in the pane. It has an All button that opens the pane, and the band disappears when no PR is in play. The last 6 PRs as `org/repo#123 ✓` links (`✗` failing, `…` pending, `merged`) and a Hide button. When the names are wider than the terminal, the row scrolls like a marquee (one character per 250 ms). While the pointer is on it, the scrolling is replaced by a still row of short links (`#123 ✓`). The pointer never reaches the mod, so this is a swap drawn by the terminal, not a real pause: the still row shows `#number` only, without the org/repo.
- **Pane** (`/prs` or `/pr-list`): per PR, repo, title, state, checks, review and conflicts, with a Refresh button and a Show band / Hide band button. The band's own Hide button is remembered across reloads; open the pane and press Show band to bring it back.

Status is polled every 60 s for PRs that are open or not yet checked. Merged and closed PRs are final and not polled again.

## Install

In Claude Code:

```
/plugin install session-prs --marketplace aqaurius6666/ai-plugins
```

The other mods in this repo need function hooks on. If nothing appears, start Claude Code with them:

```sh
CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 claude
```

## Limits

- Status is read with `gh pr view` (read-only), so the GitHub CLI must be on `PATH` and logged in (`gh auth status`). Without it a PR shows "status unavailable".
- Only Bash output is scanned. A PR URL printed by another tool is not recorded.
- Any PR URL in Bash output counts, including one that only a `gh pr view` or `gh pr list` printed, not just PRs this session created.
- A PR that `gh` cannot resolve (404, "Could not resolve to a PullRequest", e.g. a URL quoted in a test or doc) is dropped on the first check. Auth, SSO and network errors are not treated as 404: the PR stays and is retried.
- Only GitHub.com URLs are matched.
- The list is kept in the mod's own storage across reload. It is not shared between sessions.

## Test

```sh
cd plugins/session-prs && claude plugin test .
```
