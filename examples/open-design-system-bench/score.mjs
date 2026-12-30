// After a bench run: what the bench doesn't measure, read from the files it stored. Runs no agent.
// For each cell: the bench's score, `tokenrails check` on what the agent wrote (the same guidelines for both arms), and
// whether Tokenrails' hook really ran (it leaves a file per session in the temp folder, so score before a restart).
// Usage: node score.mjs <setup.mjs output folder> <bench run folder>
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const [kit, runDir] = process.argv.slice(2).map((p) => resolve(p))
const cli = join(kit, '_tokenrails', 'node_modules', 'tokenrails', 'dist', 'cli.js')
const fixture = join(kit, 'primer-b', 'fixture')
const { records } = JSON.parse(readFileSync(join(runDir, 'results.json'), 'utf8'))

for (const r of records) {
  const name = `${r.cell.system} ${r.taskId} rep${r.rep}`
  if (r.status !== 'ok') {
    console.log(`${name}: ${r.status}`)
    continue
  }
  const cell = join(runDir, r.artifacts.dir)
  const dir = mkdtempSync(join(tmpdir(), 'osb-'))
  cpSync(join(fixture, 'design'), join(dir, 'design'), { recursive: true })
  copyFileSync(join(fixture, '.tokenrails.json'), join(dir, '.tokenrails.json'))
  // Only what the agent wrote or changed; an agent that wrote nothing leaves no src
  const wrote = existsSync(join(cell, 'files', 'src'))
  if (wrote) cpSync(join(cell, 'files', 'src'), join(dir, 'src'), { recursive: true })
  const check = wrote ? spawnSync('node', [cli, 'check'], { cwd: dir, encoding: 'utf8' }) : { status: 0, stdout: '' }
  if (check.status !== 0 && check.status !== 1) throw new Error(`${name}: tokenrails check failed\n${check.stderr}`)
  const findings = check.stdout.split('\n').filter((l) => /^\S+:\d+\s/.test(l))
  const session = /"session_id":"([^"]+)"/.exec(readFileSync(join(cell, 'transcript.jsonl'), 'utf8'))?.[1]
  const hook = existsSync(join(tmpdir(), `tokenrails-${session}.json`))
  const found = wrote ? findings.length : 'n/a (nothing written)'
  console.log(
    `${name}: bench ${r.result.overall} (${r.result.gate}), tokenrails check ${found}, hook ${hook ? 'ran' : 'did not run'}, $${(r.agentMeta?.costUsd ?? 0).toFixed(2)}, ${r.agentMeta?.numTurns} turns`,
  )
  for (const f of findings) console.log(`    ${f}`)
}
