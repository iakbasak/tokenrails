import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkFile, loadTokens, sourceFiles } from '../src/core/check.js'
import { loadComponents } from '../src/core/components.js'
import { loadConfig } from '../src/core/config.js'
import type { Finding } from '../src/core/types.js'

/**
 * Scenario projects in tests/scenarios: real-looking code in each stack, with one planted value per marked line.
 * A marker says what a good check does with that line:
 *   expect: ok                  nothing reported
 *   expect: flag                reported
 *   expect: flag, no fix        reported, with no token offered (none fits, and guessing would be inventing)
 *   expect: var(--a) | var(--b) reported, and the fix names one of these
 * Lines without a marker must not be reported. The score of every scenario is written to tests/scenarios/RESULTS.md,
 * and the test fails when it changes, so a pull request shows what it made better or worse. `UPDATE=1 npm test` rewrites it.
 */
const root = resolve('tests/scenarios')
const MARKER = /expect:\s*(.+?)\s*(?:\*\/|\}|$)/

type Outcome = 'right' | 'caught, no fix' | 'caught, wrong fix' | 'missed' | 'false alarm'
interface Line {
  file: string
  line: number
  expect: string
  outcome: Outcome | 'ok'
  got: string
}

function score(name: string): Line[] {
  const dir = join(root, name)
  const config = loadConfig(dir)
  const tokens = loadTokens(dir, config)
  const components = loadComponents(dir, config.components)
  const out: Line[] = []
  for (const file of sourceFiles(dir, config).sort()) {
    const source = readFileSync(file, 'utf8')
    const findings = checkFile(file, source, tokens, config, components)
    const rel = relative(dir, file)
    source.split('\n').forEach((text, i) => {
      const line = i + 1
      const here = findings.filter((f) => f.line === line)
      const got = here.map((f: Finding) => `${f.found}${f.suggestion ? ` → ${f.suggestion}` : ''}`).join('; ')
      const expect = text.match(MARKER)?.[1]
      if (!expect) {
        if (here.length) out.push({ file: rel, line, expect: '(none)', outcome: 'false alarm', got })
        return
      }
      let outcome: Line['outcome']
      if (expect === 'ok') outcome = here.length ? 'false alarm' : 'ok'
      else if (!here.length) outcome = 'missed'
      else if (expect === 'flag') outcome = 'right'
      else if (expect === 'flag, no fix') outcome = here.some((f) => f.suggestion) ? 'caught, wrong fix' : 'right'
      else {
        const wanted = expect.split('|').map((s) => s.trim())
        const fixes = here.map((f) => f.suggestion ?? '').join(' ')
        outcome = wanted.some((w) => fixes.includes(w)) ? 'right' : fixes.trim() ? 'caught, wrong fix' : 'caught, no fix'
      }
      out.push({ file: rel, line, expect, outcome, got })
    })
  }
  return out
}

const scenarios = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()

function report(): string {
  const rows: string[] = []
  const details: string[] = []
  const totals = { planted: 0, right: 0, noFix: 0, wrongFix: 0, missed: 0, falseAlarms: 0 }
  for (const name of scenarios) {
    const lines = score(name)
    const planted = lines.filter((l) => l.expect !== 'ok' && l.expect !== '(none)')
    const count = (o: Outcome) => lines.filter((l) => l.outcome === o).length
    const r = {
      planted: planted.length,
      right: count('right'),
      noFix: count('caught, no fix'),
      wrongFix: count('caught, wrong fix'),
      missed: count('missed'),
      falseAlarms: count('false alarm'),
    }
    for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += r[k]
    rows.push(`| ${name} | ${r.planted} | ${r.right} | ${r.noFix} | ${r.wrongFix} | ${r.missed} | ${r.falseAlarms} |`)
    const off = lines.filter((l) => l.outcome !== 'ok' && l.outcome !== 'right')
    if (off.length) {
      details.push(`\n### ${name}\n`)
      for (const l of off) details.push(`- \`${l.file}:${l.line}\` ${l.outcome}: expected ${l.expect}${l.got ? `, got ${l.got.replace(/\|/g, '\\|')}` : ''}`)
    }
  }
  const t = totals
  return [
    '# Scenario results',
    '',
    'Written by `tests/scenarios.test.ts`. Planted: values a good check reports. Right: reported with the right fix (or reported, where any report is right).',
    '',
    '| Scenario | Planted | Right | Caught, no fix | Caught, wrong fix | Missed | False alarms |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    `| **Total** | ${t.planted} | ${t.right} | ${t.noFix} | ${t.wrongFix} | ${t.missed} | ${t.falseAlarms} |`,
    '',
    '## Not right yet',
    ...details,
    '',
  ].join('\n')
}

describe('scenarios', () => {
  it('scores every scenario as RESULTS.md records', () => {
    const path = join(root, 'RESULTS.md')
    const now = report()
    if (process.env.UPDATE) writeFileSync(path, now)
    expect(now).toBe(readFileSync(path, 'utf8'))
  })
})
