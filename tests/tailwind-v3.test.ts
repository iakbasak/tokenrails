import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { checkFile } from '../src/core/check.js'

const fixture = resolve('tests/fixtures/tailwind-v3')
const configPath = join(fixture, 'tailwind.config.js')
const tokens = readTokens(configPath, readFileSync(configPath, 'utf8'))
const config = { tokens: 'tailwind.config.js', include: ['src'], exclude: [] as string[], runtime: [] as string[], off: [] as string[] }
const run = (file: string) => checkFile(file, readFileSync(join(fixture, 'src', file), 'utf8'), tokens, config).map((f) => [f.found, f.suggestion])

/** A config written to a fresh folder, so Node loads it as that kind of module. */
function load(name: string, source: string) {
  const dir = mkdtempSync(join(tmpdir(), 'tokenrails-tw-'))
  writeFileSync(join(dir, name), source)
  try {
    return readTokens(join(dir, name), source)
  } finally {
    rmSync(dir, { recursive: true })
  }
}

describe('Tailwind v3 config', () => {
  it('reads theme and theme.extend, with classes and theme() references', () => {
    expect(tokens.source).toMatch(/^tailwind-v3/)
    const byName = Object.fromEntries(tokens.tokens.map((t) => [t.name, t]))
    expect(byName['color-primary']).toMatchObject({ value: '#3b3fd8', utility: 'primary', ref: "theme('colors.primary.DEFAULT')" })
    expect(byName['color-primary-600']).toMatchObject({ value: '#2f33b0', utility: 'primary-600' })
    expect(byName['spacing-0.5']).toMatchObject({ value: '2px', ref: "theme('spacing[0.5]')" })
    expect(byName['radius-DEFAULT']).toMatchObject({ value: '6px', utility: '' })
    expect(byName['text-sm'].value).toBe('13px')
    expect(byName['text-lg'].value).toBe('18px')
    expect(byName['font-sans'].value).toBe('"Inter Variable", system-ui, sans-serif')
    expect(byName['shadow-focus'].value).toBe('0 0 0 2px #3b3fd8')
  })

  it('takes usage notes from comments in the config', () => {
    const usage = Object.fromEntries(tokens.tokens.map((t) => [t.name, t.usage]))
    expect(usage['color-primary']).toBe('Primary actions and links')
    expect(usage['color-primary-600']).toBe('Hover on primary actions')
    expect(usage['color-surface']).toBe('Page and card ground')
    expect(usage['spacing-2']).toBe('Gap between a label and its control')
    expect(usage['color-ink']).toBeUndefined()
  })

  it('suggests v3 utilities in components', () => {
    expect(run('Card.tsx')).toEqual([
      ['bg-[#ffffff]', 'bg-surface'],
      ['p-[16px]', 'p-4'],
      ['rounded-[10px]', 'rounded-lg'],
      ['hover:bg-[#2f33b0]', 'bg-primary-600'],
      ['color: #121212', 'the class text-ink'],
      ['paddingTop: 8px', 'the class pt-2'],
      ['text-[18px]', 'text-lg'],
    ])
  })

  it("suggests theme() in stylesheets, and DEFAULT as the bare class's value", () => {
    expect(run('card.css')).toEqual([
      ['#3b3fd8', "theme('colors.primary.DEFAULT')"],
      ['6px', "theme('borderRadius.DEFAULT')"],
    ])
  })

  it('treats var(--color-primary) as undefined: v3 tokens are not CSS variables', () => {
    const findings = checkFile('a.css', '.a { color: var(--color-primary); }', tokens, config)
    expect(findings.map((f) => f.rule)).toEqual(['undefined-variable'])
  })

  it('loads ESM configs', () => {
    const esm = load('tailwind.config.mjs', "export default { theme: { extend: { colors: { brand: '#b3122e' } } } }")
    expect(esm.tokens).toEqual([{ name: 'color-brand', value: '#b3122e', usage: undefined, utility: 'brand', ref: "theme('colors.brand')" }])
  })

  it("flags spacing classes outside a scale that replaces Tailwind's, and suggests the tokens around them", () => {
    const own = load('tailwind.config.cjs', "module.exports = { theme: { spacing: { 2: '8px', 4: '16px', 6: '24px' } } }")
    expect(own.spacingScale).toEqual(['2', '4', '6'])
    const f = checkFile('A.tsx', '<div className="p-5 -mt-2 md:gap-x-3 m-auto" />', own, config)
    expect(f.map((x) => [x.found, x.suggestion])).toEqual([
      ['p-5', 'p-4 or p-6 (it falls between them; choose by their usage notes)'],
      ['md:gap-x-3', 'gap-x-2 or gap-x-4 (it falls between them; choose by their usage notes)'],
    ])
    // theme.extend.spacing keeps Tailwind's scale, so p-5 is a real class
    const extended = load('tailwind.config.cjs', "module.exports = { theme: { extend: { spacing: { 18: '72px' } } } }")
    expect(extended.spacingScale).toBeUndefined()
    expect(checkFile('A.tsx', '<div className="p-5" />', extended, config)).toEqual([])
  })

  // Node strips TypeScript types from 22.18 on; earlier versions get a message saying so
  const [major, minor] = process.versions.node.split('.').map(Number)
  it.runIf(major > 22 || (major === 22 && minor >= 18))('loads TypeScript configs', () => {
    const ts = load('tailwind.config.ts', "import type { Config } from 'tailwindcss'\nexport default { theme: { spacing: { 4: '16px' } } } satisfies Config")
    expect(ts.tokens.map((t) => t.name)).toEqual(['spacing-4'])
  })

  it('says what to do when the config cannot be loaded', () => {
    expect(() => load('tailwind.config.js', "module.exports = { theme: { colors: require('tailwind-plugin-missing') } }")).toThrow(/Run npm install/)
  })

  it('init points .tokenrails.json at the Tailwind config', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    rmSync(join(dir, '.tokenrails.json'))
    spawnSync('node', [resolve('dist/cli.js'), 'init'], { cwd: dir })
    expect(JSON.parse(readFileSync(join(dir, '.tokenrails.json'), 'utf8')).tokens).toBe('tailwind.config.js')
    const r = spawnSync('node', [resolve('dist/cli.js'), 'check'], { cwd: dir, encoding: 'utf8' })
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('use bg-surface')
  })
})
