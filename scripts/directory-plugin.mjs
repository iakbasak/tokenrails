// Keeps the directory edition of the plugin (plugins/tokenrails-directory) in step with the full plugin.
//
// Anthropic's plugin directory accepts hooks and scripts only from Verified organizations, so the
// directory edition is the skill alone. Its SKILL.md is the full plugin's, with its own "## Checking"
// section (no plugin hook), and every `npx tokenrails` pinned to this release, as the directory asks
// for packages a plugin runs. Its version is package.json's.
//
//   node scripts/directory-plugin.mjs          update the directory edition
//   node scripts/directory-plugin.mjs --check  exit 1 if it is out of step (tests and CI)
import { readFileSync, writeFileSync } from 'node:fs'

const FULL = 'plugins/tokenrails'
const DIRECTORY = 'plugins/tokenrails-directory'
const CHECKING = '## Checking\n'
const check = process.argv.includes('--check')

const read = (path) => readFileSync(path, 'utf8')
const stale = []
function write(path, text) {
  if (read(path) === text) return
  stale.push(path)
  if (!check) writeFileSync(path, text)
}

const { version } = JSON.parse(read('package.json'))
const pin = (text) => text.replace(/npx tokenrails(@[^\s`]+)?(?=[\s`])/g, `npx tokenrails@${version}`)

const skill = `${DIRECTORY}/skills/tokenrails/SKILL.md`
const full = read(`${FULL}/skills/tokenrails/SKILL.md`)
const own = read(skill)
write(skill, pin(full.slice(0, full.indexOf(CHECKING)) + own.slice(own.indexOf(CHECKING))))
write(`${DIRECTORY}/README.md`, pin(read(`${DIRECTORY}/README.md`)))

const manifest = `${DIRECTORY}/.claude-plugin/plugin.json`
write(manifest, read(manifest).replace(/"version": "[^"]*"/, `"version": "${version}"`))

write(`${DIRECTORY}/LICENSE`, read('LICENSE'))

if (stale.length) {
  console.log(`${check ? 'Out of step' : 'Updated'}: ${stale.join(', ')}`)
  if (check) {
    console.log('Run node scripts/directory-plugin.mjs')
    process.exit(1)
  }
}
