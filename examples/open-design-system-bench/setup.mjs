// Sets up Open Design System Bench to compare Primer without Tokenrails (primer-a) and with it (primer-b).
// Changes nothing in the bench: both arms are ordinary systems in a config of their own. Runs no agent and costs nothing.
// Usage: node setup.mjs <bench checkout, after npm install> <empty output folder>
import { execFileSync } from 'node:child_process'
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const TOKENRAILS = '0.14.1'
const PRIMER = '38.50.0'
const here = dirname(fileURLToPath(import.meta.url))
if (process.argv.length !== 4) {
  console.error('Usage: node setup.mjs <bench checkout> <empty output folder>')
  process.exit(2)
}
const [bench, out] = process.argv.slice(2).map((p) => resolve(p))
if (existsSync(out) && readdirSync(out).length) {
  console.error(`${out} is not empty.`)
  process.exit(2)
}
// The bench installs each fixture once and reuses that copy, so one from an earlier setup would run instead of this one
const stale = ['primer-a', 'primer-b'].map((arm) => join(bench, 'fixtures', '.prepared', `${arm}-app`)).filter((p) => existsSync(p))
if (stale.length) {
  console.error(`Left from an earlier setup, delete first:\n${stale.join('\n')}`)
  process.exit(2)
}
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
const primer = join(here, '..', 'primer', 'design')

const system = (arm) => ({
  root: join(out, arm),
  rootEnv: `PRIMER_${arm.at(-1).toUpperCase()}_DIR`,
  componentsSrc: 'src',
  componentsPkg: '@primer/react',
  foundationsPkg: '@primer/primitives',
  foundationsCss: 'fixture/design/primer.css',
  extraPackages: [{ pkg: '@primer/octicons-react', src: '.' }],
  catalogStrategy: 'catalog-json',
  catalogFile: 'catalog.json',
  consume: 'npm',
  packageSpec: `@primer/react@${PRIMER}`,
  fixtureTemplate: join(out, arm, 'fixture'),
  agentContext: { agentsMd: ['AGENTS.md'] },
})

for (const arm of ['primer-a', 'primer-b']) {
  const root = join(out, arm)
  const fixture = join(root, 'fixture')
  mkdirSync(join(fixture, 'design'), { recursive: true })
  cpSync(join(here, 'fixture'), fixture, { recursive: true })
  renameSync(join(fixture, 'gitignore'), join(fixture, '.gitignore'))
  copyFileSync(join(primer, 'primer.css'), join(fixture, 'design', 'primer.css'))
  copyFileSync(join(here, 'agents-both.md'), join(root, 'AGENTS.md'))
}

// The catalog both arms are graded against, from the package itself
const types = join(out, '_types')
mkdirSync(types)
write(join(types, 'package.json'), { private: true })
run(
  'npm',
  ['install', '--ignore-scripts', '--no-audit', '--no-fund', `@primer/react@${PRIMER}`, 'react@19', 'react-dom@19', '@types/react@19', 'typescript@5.9'],
  types,
)
process.stdout.write(run('node', [join(here, 'catalog.mjs'), types, join(out, 'primer-a', 'catalog.json')], out))
copyFileSync(join(out, 'primer-a', 'catalog.json'), join(out, 'primer-b', 'catalog.json'))

// primer-b only: Tokenrails, as `init` sets it up
const b = join(out, 'primer-b', 'fixture')
const pkg = json(join(b, 'package.json'))
pkg.devDependencies.tokenrails = TOKENRAILS
write(join(b, 'package.json'), pkg)
copyFileSync(join(here, '..', 'primer', '.tokenrails.json'), join(b, '.tokenrails.json'))
// The guidelines of examples/primer as they are, then every other component Primer lists and hasn't deprecated, by name
// and import alone. All of them, so nothing here is picked for the bench's tasks.
const guidelines = json(join(primer, 'components.json'))
const listed = Object.values(json(join(types, 'node_modules/@primer/react/generated/components.json')).components)
for (const c of listed)
  if (c.status !== 'deprecated' && !guidelines[c.name] && c.importPath && !c.importPath.endsWith('/deprecated')) guidelines[c.name] = { import: c.importPath }
write(join(b, 'design', 'components.json'), guidelines)
// Run from a folder of its own: inside the fixture, npx would look for an install that isn't there yet
const tool = join(out, '_tokenrails')
mkdirSync(tool)
write(join(tool, 'package.json'), { private: true })
run('npm', ['install', '--no-audit', '--no-fund', `tokenrails@${TOKENRAILS}`], tool)
const cli = join(tool, 'node_modules', 'tokenrails', 'dist', 'cli.js')
process.stdout.write(run('node', [cli, 'init', '--autopilot'], b))
writeFileSync(join(b, 'design', 'brief.txt'), run('node', [cli, 'brief'], b))
appendFileSync(join(out, 'primer-b', 'AGENTS.md'), readFileSync(join(here, 'agents-tokenrails.md')))

const config = join(out, 'systems.config.json')
write(config, { dataDir: 'data', systems: { 'primer-a': system('primer-a'), 'primer-b': system('primer-b') } })
console.log(`\nReady: ${config}`)
