# assets

README media for the plugins on `main`. Kept off `main` so `/plugin install` doesn't copy it
(Claude Code clones only `main`, `--depth 1`).

Link from a README as `https://github.com/aqaurius6666/ai-plugins/blob/assets/<plugin>/<file>?raw=true`
(works for a private repo too; raw.githubusercontent.com URLs don't).

- `env-badge/`: `demo.gif` is rendered from `index.html` by `record.mjs`
  (`npm i --no-save playwright gifenc pngjs && node record.mjs`; JetBrains Mono and Instrument Sans must be installed).
- `shell-prettier/`: `demo.gif` is rendered from `index.html` by `record.mjs` (same command and fonts).
  The pane uses the plugin's own `split.ts`, copied in by `node sync.mjs`; run it after `split.ts` changes on `main`.
