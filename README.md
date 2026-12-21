# ai-plugins

Personal Claude Code plugins, one monorepo, one marketplace (`aqaurius6666`).

## Install

```
/plugin marketplace add aqaurius6666/ai-plugins
/plugin install <plugin>@aqaurius6666
```

## Plugins

| Plugin | What it does |
|---|---|
| [blast-radius](plugins/blast-radius) | Preview what a Bash command (rm, chains, pipes) would affect, under the permission dialog |
| [codemode-preview](plugins/codemode-preview) | Code Mode script waiting for approval, JavaScript highlighted, pinned at the top of shell-center's pane |
| [copy-segment](plugins/copy-segment) | Copy buttons under each reply: copy one table or one fenced code block, not the whole reply |
| [env-badge](plugins/env-badge) | Badge under each Bash row naming the target env (AWS profile, kube context) |
| [footprint](plugins/footprint) | Live map of aws/kubectl commands and MCP calls: what was touched, read vs write |
| [session-prs](plugins/session-prs) | Every PR created in this session in one band and pane, with checks, review and merge state |
| [shell-center](plugins/shell-center) | One pane for the pending Bash command or Code Mode script; shell-prettier, blast-radius and codemode-preview draw their sections into it |
| [shell-prettier](plugins/shell-prettier) | Pane showing the pending Bash command, one command per line |
| [slash-alias](plugins/slash-alias) | Expand short slash aliases with Tab |
| [statusline](plugins/statusline) | Two-line status line (context, 5h/7d limits, branch, subagents, cost/hr) and one-line subagent rows |

## Development

- Test one plugin: `cd plugins/<name> && claude plugin test .`
- Tests live in `plugins/<name>/tests/`. Every test is a `*.test.ts(x)` importing `claude-code/testing`. The kit has no fs, network or process, and imports only code files (no `.json`).
- All plugins extend `tsconfig.base.json`.
- Commits and PR titles must be `<type>(<plugin>): <subject>`, e.g. `fix(footprint): ...`. Use `repo` as plugin for root-level changes.
- One commit per plugin: a commit may only touch `plugins/<plugin>/**` (or, for `repo`, nothing under `plugins/`). Touching several plugins? One commit each, then merge the PR with "rebase and merge", not squash.
- Every `plugin.json` sets `author`, `homepage`, `repository`, `license` (MIT), `keywords`. Every README has an `/plugin install <name> --marketplace aqaurius6666/ai-plugins` line.
- README media (gifs, demo sources) live on the `assets` branch, linked as `https://github.com/aqaurius6666/ai-plugins/blob/assets/<plugin>/<file>?raw=true`. Keep binaries off `main`: `/plugin install` copies the whole plugin folder.
- Repo-level skills (e.g. `/maintain-verification-skill`) live in `.claude/skills/`; per-plugin verify skills in `plugins/<name>/.claude/skills/`.
- Enable the local hook once per clone: `git config core.hooksPath .githooks`

## Releases

- release-please manifest mode: one release PR per plugin, from commits touching `plugins/<name>/**`.
- `release.yml` merges each release PR as soon as it opens, so every `feat`/`fix` on main is released at once.
- A release PR bumps `plugins/<name>/.claude-plugin/plugin.json`, writes the changelog, tags `<name>--v<version>`.
- Users get a new copy only when `version` changes; plugins load from `main` HEAD, so new installs may include unreleased commits.
- Config: `release-please-config.json`, `.release-please-manifest.json`, `.github/workflows/release.yml`.
- `commit-lint.yml` checks commit subjects and PR title on every PR; `validate.yml` runs `claude plugin validate .` and `claude plugin test` for every plugin.

## TODO

- [ ] `packages/shared`: bash parsing (`blast-radius/hooks/parse.ts`, `footprint/hooks/parse.ts`, `shell-prettier/hooks/split.ts`)
- [ ] Shared `config.ts` (env-badge, slash-alias each have one)
- [ ] Shared `types/index.d.ts` (blast-radius, footprint, shell-prettier)

## License

[MIT](LICENSE)
