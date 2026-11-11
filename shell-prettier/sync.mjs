// Copies main's plugins/shell-prettier/hooks/split.ts into index.html (types stripped),
// so the pane in the demo splits and colors commands exactly like the plugin.
//   node sync.mjs   (run from a clone; reads the `main` branch through git)
import { execFileSync } from 'node:child_process'
import { stripTypeScriptTypes } from 'node:module'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const ts = execFileSync('git', ['show', 'origin/main:plugins/shell-prettier/hooks/split.ts'], { encoding: 'utf8' })
const js = stripTypeScriptTypes(ts).replace(/^export /gm, '')
const file = fileURLToPath(new URL('index.html', import.meta.url))
const html = fs.readFileSync(file, 'utf8')
const [a, b] = ['/* split.ts:begin */', '/* split.ts:end */']
const out = html.slice(0, html.indexOf(a) + a.length) + '\n' + js.trim() + '\n' + html.slice(html.indexOf(b))
fs.writeFileSync(file, out)
console.log('synced split.ts into index.html')
