import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { checkFile } from '../src/core/check.js'
import { missingUsage } from '../src/rules/index.js'

const dir = 'tests/fixtures/project'
const tokens = readTokens(`${dir}/design/tokens.json`, readFileSync(`${dir}/design/tokens.json`, 'utf8'))
const config = { tokens: 'design/tokens.json', include: ['src'], exclude: [] as string[], runtime: [] as string[], off: [] as string[] }
const run = (file: string, off: string[] = []) => checkFile(file, readFileSync(`${dir}/src/${file}`, 'utf8'), tokens, { ...config, off })

describe('rules', () => {
  it('passes a stylesheet that uses tokens, calc, media queries and local custom properties', () => {
    expect(run('good.css')).toEqual([])
  })

  it('catches raw values and suggests the token with the same value', () => {
    const f = run('bad.css').filter((x) => x.rule === 'raw-values')
    expect(f.map((x) => [x.line, x.found, x.suggestion])).toEqual([
      [2, '#3b3fd8', 'var(--system)'],
      [3, '16px', 'var(--space-4)'],
      [4, '200ms', undefined],
    ])
  })

  it('catches a variable that is not a token', () => {
    const f = run('bad.css').filter((x) => x.rule === 'undefined-variable')
    expect(f.map((x) => [x.line, x.found])).toEqual([[5, 'var(--brand)']])
  })

  it('suggests a token from the family the property needs', () => {
    const t = readTokens('t.css', ':root {\n  --space-4: 16px;\n  --text-md: 16px;\n  --weight-medium: 500;\n  --z-header: 500;\n}')
    const css = '.a { padding: 16px; font-size: 16px; font-weight: 500; z-index: 500; }'
    const f = checkFile('a.css', css, t, config)
    expect(f.map((x) => [x.found, x.suggestion])).toEqual([
      ['16px', 'var(--space-4)'],
      ['16px', 'var(--text-md)'],
      ['500', 'var(--weight-medium)'],
      ['500', 'var(--z-header)'],
    ])
  })

  it('accepts custom properties set at runtime when the config lists them', () => {
    expect(checkFile('a.css', '.a { background: var(--bn-deep); }', tokens, { ...config, runtime: ['bn-deep'] })).toEqual([])
  })

  it('suggests nothing rather than a token from the wrong family', () => {
    const t = readTokens('t.css', ':root {\n  --space-4: 16px;\n}')
    expect(checkFile('a.css', '.a { font-size: 16px; }', t, config)[0].suggestion).toBeUndefined()
  })

  it('catches a token made up outside the token file, but not one built from tokens', () => {
    const css = [
      ':root {',
      '  --motion-fast: 120ms;',
      '  --accent-hover: color-mix(in srgb, var(--system), var(--ink) 15%);',
      '  --lift: calc(var(--space-4) * -1);',
      '  --brand: #3b3fd8;',
      '}',
      '.a { transition: color var(--motion-fast); --tint: black; }',
    ].join('\n')
    const f = checkFile('a.css', css, tokens, config)
    expect(f.map((x) => [x.rule, x.line, x.found, x.suggestion])).toEqual([
      ['local-tokens', 2, '--motion-fast: 120ms', undefined],
      ['local-tokens', 3, '--accent-hover: color-mix(in srgb, var(--system), var(--ink) 15%)', undefined],
      ['local-tokens', 5, '--brand: #3b3fd8', 'var(--system)'],
      ['local-tokens', 7, '--tint: black', undefined],
    ])
  })

  it('suggests a token for a made-up custom property only from its own family', () => {
    const t = readTokens('t.css', ':root {\n  --space-4: 16px;\n  --text-md: 16px;\n  --surface: #ffffff;\n  --on-brand: #ffffff;\n}')
    const css = ':root {\n  --text-md: 16px;\n  --text-lead: 16px;\n  --space-gutter: 16px;\n  --on-brand: #ffffff;\n  --tile: #ffffff;\n}'
    expect(checkFile('a.css', css, t, config).map((x) => [x.found, x.suggestion])).toEqual([
      ['--text-md: 16px', 'var(--text-md)'],
      ['--text-lead: 16px', 'var(--text-md)'],
      ['--space-gutter: 16px', 'var(--space-4)'],
      ['--on-brand: #ffffff', 'var(--on-brand)'],
      ['--tile: #ffffff', undefined],
    ])
  })

  it('leaves the 1px of a visually-hidden class alone, but not 1px elsewhere', () => {
    const css = [
      '.sr-only {',
      '  position: absolute;',
      '  width: 1px; height: 1px;',
      '  margin: -1px;',
      '  overflow: hidden;',
      '  clip: rect(0 0 0 0);',
      '}',
      '.line { height: 1px; }',
    ].join('\n')
    const f = checkFile('a.css', css, tokens, config)
    expect(f.map((x) => [x.line, x.found])).toEqual([[8, '1px']])
  })

  it('catches a colour mixed from tokens', () => {
    const f = checkFile('a.css', '.a { background: color-mix(in srgb, var(--system) 88%, var(--ink)); }', tokens, config)
    expect(f.map((x) => [x.rule, x.found])).toEqual([['raw-values', 'color-mix(']])
  })

  it('lets a team switch a rule off', () => {
    expect(run('bad.css', ['raw-values', 'local-tokens', 'undefined-variable'])).toEqual([])
  })

  it('lists tokens without a usage note', () => {
    expect(missingUsage(tokens).map((f) => f.found)).toEqual(['space-6'])
  })
})
