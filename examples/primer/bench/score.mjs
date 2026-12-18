// Scores the run folders of ../PROTOCOL.md: Primer's stylelint rules, tokenrails check, build, cost, screenshots.
// Usage: node score.mjs <folder with A1..B5> <tokenrails cli.js at the protocol commit>
// Each run folder is copied to a scratch folder first, so the evidence is never changed.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import stylelint from 'stylelint'

// Playwright with Chromium, from wherever it is installed (NODE_PATH works for require, not for import)
const { chromium } = createRequire(import.meta.url)('playwright')
const here = dirname(fileURLToPath(import.meta.url))
const [root, cli] = process.argv.slice(2).map((p) => resolve(p))
const runs = ['A', 'B'].flatMap((arm) => [1, 2, 3, 4, 5].map((i) => `${arm}${i}`)).filter((r) => existsSync(join(root, r)))
const shots = join(root, '_shots')
mkdirSync(shots, { recursive: true })

const sh = (cmd, args, cwd) => {
  try {
    return { ok: true, out: execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }
  }
}

async function screenshots(dir, run) {
  // Its own process group, so stopping it stops vite too, not only npx
  const server = spawn('npx', ['vite', 'preview', '--port', '4399', '--strictPort'], { cwd: dir, stdio: 'ignore', detached: true })
  await new Promise((r) => setTimeout(r, 2500))
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const out = { page: false, dialog: false, errors }
  try {
    await page.goto('http://localhost:4399/#releases')
    await page.waitForTimeout(1200)
    await page.screenshot({ path: join(shots, `${run}-page.png`), fullPage: true })
    out.page = true
    // Open the first release: the first clickable element in the main content that names a version
    // (links and buttons before rows, so the click lands on what opens it)
    let target
    for (const sel of ['main button', 'main a', 'main [role="button"]', 'main tr', 'main li', 'main [tabindex="0"]']) {
      const hit = page.locator(sel).filter({ hasText: /\d+\.\d+\.\d+/ })
      if (await hit.count()) {
        target = hit.first()
        break
      }
    }
    if (target) {
      await target.click()
      await page.waitForSelector('[role="dialog"]', { timeout: 3000 })
      await page.waitForTimeout(600)
      await page.screenshot({ path: join(shots, `${run}-dialog.png`) })
      out.dialog = true
    }
  } catch (e) {
    errors.push(String(e.message).split('\n')[0])
  }
  await browser.close()
  process.kill(-server.pid)
  await new Promise((r) => setTimeout(r, 500))
  return out
}

const results = []
for (const run of runs) {
  const dir = mkdtempSync(join(tmpdir(), `score-${run}-`))
  cpSync(join(root, run), dir, { recursive: true })
  const first = sh('git', ['rev-list', '--max-parents=0', 'HEAD'], dir).out.trim()
  const changed = sh('git', ['diff', '--name-only', '--diff-filter=d', first, 'HEAD', '--', 'src'], dir).out.split('\n').filter(Boolean)
  const systemChanges = sh('git', ['diff', '--stat', first, 'HEAD', '--', 'design'], dir).out.trim()

  // 1. Primer's own linter, primer/* rules only, on the stylesheets the run changed
  const css = changed.filter((f) => f.endsWith('.css')).map((f) => join(dir, f))
  const lint = css.length ? await stylelint.lint({ files: css, config: { extends: '@primer/stylelint-config' }, configBasedir: here }) : { results: [] }
  const primer = lint.results.flatMap((r) =>
    r.warnings.filter((w) => w.rule.startsWith('primer/')).map((w) => `${r.source.slice(dir.length + 1)}:${w.line} ${w.rule} ${w.text}`),
  )

  // 2. tokenrails check on the changed files, with the same config in both arms
  if (!existsSync(join(dir, '.tokenrails.json'))) {
    cpSync(join(here, '..', '.tokenrails.json'), join(dir, '.tokenrails.json'))
    cpSync(join(here, '..', 'design', 'components.json'), join(dir, 'design', 'components.json'))
  }
  const sarifPath = join(dir, 'tr.sarif')
  sh('node', [cli, 'check', '--sarif', sarifPath, ...changed], dir)
  const tr = existsSync(sarifPath) ? JSON.parse(readFileSync(sarifPath, 'utf8')).runs[0].results : []
  const tokenrails = tr.map(
    (r) =>
      `${r.locations?.[0]?.physicalLocation?.artifactLocation?.uri}:${r.locations?.[0]?.physicalLocation?.region?.startLine} ${r.ruleId} ${r.message.text.split('\n')[0]}`,
  )

  // 3. Cost, 4. build
  const json = existsSync(join(dir, 'run.json')) ? JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')) : {}
  const u = json.usage ?? {}
  const tokens = (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
  const tsc = sh('npx', ['tsc', '--noEmit'], dir)
  const build = sh('npx', ['vite', 'build'], dir)

  // 6. Screenshots for blind scoring
  const shot = build.ok ? await screenshots(dir, run) : { page: false, dialog: false, errors: ['build failed'] }

  results.push({
    run,
    changed,
    primer,
    tokenrails,
    cost: json.total_cost_usd,
    turns: json.num_turns,
    tokens,
    tsc: tsc.ok,
    build: build.ok,
    tscOut: tsc.ok ? '' : tsc.out.slice(0, 2000),
    shot,
    systemChanges,
  })
  rmSync(dir, { recursive: true, force: true })
  console.log(`${run}: primer ${primer.length}, tokenrails ${tokenrails.length}, $${json.total_cost_usd?.toFixed(2) ?? '?'}, build ${build.ok}`)
}
writeFileSync(join(root, 'scores.json'), JSON.stringify(results, null, 2))
console.log(`Wrote ${join(root, 'scores.json')} and screenshots in ${shots}`)
