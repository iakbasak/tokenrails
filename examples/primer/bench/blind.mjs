// Copies the screenshots to random names for blind scoring, and writes the key to a separate file.
// Usage: node blind.mjs <folder with _shots>   →   <folder>/_blind/*.png and <folder>/_blind-key.json
import { randomBytes } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(process.argv[2])
const out = join(root, '_blind')
mkdirSync(out, { recursive: true })
const runs = [...new Set(readdirSync(join(root, '_shots')).map((f) => f.split('-')[0]))]
const key = {}
for (const run of runs) {
  // One id per run, so a page and its dialog are scored together; the ids sort in random order
  const id = randomBytes(3).toString('hex')
  key[id] = run
  for (const kind of ['page', 'dialog']) {
    try {
      copyFileSync(join(root, '_shots', `${run}-${kind}.png`), join(out, `${id}-${kind}.png`))
    } catch {
      // A run with no dialog screenshot is scored on its page alone
    }
  }
}
writeFileSync(join(root, '_blind-key.json'), JSON.stringify(key, null, 2))
console.log(`${runs.length} runs in ${out}. The key is in _blind-key.json: don't open it until scoring is done.`)
