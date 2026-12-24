import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { checkFile } from '../src/core/check.js'
import { lookAlikes, normalize } from '../src/core/suggest.js'
import { missingUsage } from '../src/rules/index.js'

const dir = 'tests/fixtures/project'
const tokens = readTokens(`${dir}/design/tokens.json`, readFileSync(`${dir}/design/tokens.json`, 'utf8'))
const config = { tokens: 'design/tokens.json', include: ['src'], exclude: [] as string[], runtime: [] as string[], off: [] as string[] }
const run = (file: string, off: string[] = []) => checkFile(file, readFileSync(`${dir}/src/${file}`, 'utf8'), tokens, { ...config, off })

describe('rules', () => {
  it('reads what a stylesheet means, not every word or number in it', () => {
    const set = readTokens('tokens.css', ':root {\n  --danger: #ff6347; /* Errors */\n  --space-4: 16px;\n}')
    const found = (css: string) =>
      checkFile('a.css', css, set, config)
        .filter((f) => f.rule === 'raw-values')
        .map((f) => [f.line, f.found, f.suggestion])
    // Every CSS colour name where a colour goes, with the token it matches
    expect(found('.a { color: tomato; }\n.b { border: 1px solid tan; }')).toEqual([
      [1, 'tomato', 'var(--danger)'],
      [2, 'tan', undefined],
      [2, '1px', undefined],
    ])
    // A name elsewhere, the text a `content` shows, an @supports condition and a zero in any unit are not design values
    expect(found('.a { animation-name: orange; }')).toEqual([])
    expect(found('.b::before { content: "12px #fff"; }')).toEqual([])
    expect(found('@supports (width: 10px) {\n  .c { display: grid; }\n}')).toEqual([])
    expect(found('.d { margin: 0px; padding: 0rem 0; inset: -0px; }')).toEqual([])
  })

  it('catches a font named by hand where the system has font tokens', () => {
    const typed = readTokens('tokens.css', ':root {\n  --font-sans: "Inter", sans-serif; /* Body and UI */\n  --font-size-md: 16px;\n}')
    const fonts = (css: string, set = typed) =>
      checkFile('a.css', css, set, config)
        .filter((f) => f.rule === 'raw-values')
        .map((f) => [f.found, f.suggestion ?? f.detail])
    expect(fonts('.a { font-family: Inter, sans-serif; }')).toEqual([['Inter, sans-serif', 'var(--font-sans)']])
    expect(fonts('.a { font-family: Arial; }')).toEqual([['Arial', "The system's fonts: var(--font-sans) (Body and UI). Use the one whose note fits."]])
    expect(fonts('.a { font-family: var(--font-sans); }\n.b { font-family: inherit; }')).toEqual([])
    // A system with no font tokens says nothing about fonts
    expect(fonts('.a { font-family: Arial; }', readTokens('tokens.css', ':root {\n  --space-4: 16px;\n}'))).toEqual([])
  })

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

describe('values that mean the same, and the nearest token', () => {
  const t = readTokens(
    't.css',
    ':root {\n  --surface: #ffffff;\n  --brand: #7a3e1d;\n  --space-2: 8px;\n  --space-3: 12px;\n  --space-4: 16px;\n  --duration-fast: 150ms;\n}',
  )
  const fix = (css: string) => checkFile('a.css', `.a { ${css} }`, t, config).map((x) => x.suggestion)

  it('reads #fff, #FFFFFF, white and rgb(255 255 255) as one colour', () => {
    expect(normalize('#FFF')).toBe('#ffffff')
    expect(normalize('white')).toBe('#ffffff')
    expect(normalize('rgb(255 255 255)')).toBe('#ffffff')
    // See-through white is not white, however it is written
    expect(normalize('rgba(255, 255, 255, 0.5)')).toBe('rgb(255 255 255 / 0.5)')
    expect(normalize('#ffffff80')).toBe('rgb(255 255 255 / 0.5)')
    expect(fix('background: #fff;')).toEqual(['var(--surface)'])
  })

  it('reads 1rem as 16px and 0.15s as 150ms', () => {
    expect(fix('padding: 1rem;')).toEqual(['var(--space-4)'])
    expect(fix('transition: color 0.15s;')).toEqual(['var(--duration-fast)'])
  })

  it('names the token a value is a hair off, and the two a value falls between', () => {
    expect(fix('color: #7a3e1e;')[0]).toMatch(/^var\(--brand\) \(the nearest token/)
    expect(fix('padding: 15px;')[0]).toMatch(/^var\(--space-4\) \(the nearest token/)
    expect(fix('padding: 10px;')[0]).toMatch(/^var\(--space-2\) or var\(--space-3\)/)
  })

  it('offers nothing for a different colour or a value outside the scale', () => {
    expect(fix('color: #123456;')).toEqual([undefined])
    expect(fix('padding: 200px;')).toEqual([undefined])
    expect(fix('padding: 2px;')).toEqual([undefined])
  })

  it('leaves out a neighbour of a different kind: 20px is not almost a 999px pill', () => {
    const r = readTokens('r.css', ':root {\n  --radius-sm: 6px;\n  --radius-md: 12px;\n  --radius-pill: 999px;\n}')
    const s = checkFile('a.css', '.a { border-radius: 20px; }', r, config).map((x) => x.suggestion)
    expect(s[0]).toMatch(/^var\(--radius-md\)/)
    expect(s[0]).not.toContain('radius-pill')
  })
})

describe('css-in-js', () => {
  it('checks the CSS inside styled-components and css templates, at their lines', () => {
    const t = readTokens('t.css', ':root {\n  --space-4: 16px;\n  --radius-pill: 999px;\n}')
    const source = [
      "import styled from 'styled-components'",
      'const B = styled.button`',
      '  padding: 16px;',
      "  border-radius: ${(p) => (p.round ? '999px' : 'var(--radius-pill)')};",
      '  color: var(--nope);',
      '`',
      'const label = `padding: 16px`',
    ].join('\n')
    const f = checkFile('B.tsx', source, t, config)
    expect(f.map((x) => [x.rule, x.line, x.suggestion])).toEqual([
      ['raw-values', 3, 'var(--space-4)'],
      ['raw-values', 4, 'var(--radius-pill)'],
      ['undefined-variable', 5, undefined],
    ])
    expect(checkFile('B.tsx', source, t, { ...config, off: ['raw-values'] }).map((x) => x.rule)).toEqual(['undefined-variable'])
  })
})

describe('look-alike colours', () => {
  it('lists colour tokens a shade apart, but not the same colour in two roles', () => {
    const t = readTokens('t.css', ':root {\n  --surface: #ffffff;\n  --on-brand: #ffffff;\n  --brand: #7a3e1d;\n  --brand-alt: #7b3f1d;\n}')
    expect(lookAlikes(t).map(([a, b]) => [a.name, b.name])).toEqual([['brand', 'brand-alt']])
  })
})

describe('object-styles', () => {
  const t = readTokens('t.css', ':root {\n  --space-4: 16px;\n  --surface: #ffffff;\n}')
  const check = (source: string) => checkFile('S.tsx', source, t, config).map((x) => [x.line, x.found, x.suggestion])

  it('checks React Native StyleSheet.create, sx and styles objects, with bare numbers as pixels', () => {
    const source = [
      'const s = StyleSheet.create({',
      "  card: { padding: 16, backgroundColor: '#fff', flex: 1, opacity: 0.5 },",
      '})',
      "const x = <Box sx={{ marginTop: '16px' }} />",
    ].join('\n')
    expect(check(source)).toEqual([
      [2, 'padding: 16', 'var(--space-4)'],
      [2, "backgroundColor: '#fff'", 'var(--surface)'],
      [4, "marginTop: '16px'", 'var(--space-4)'],
    ])
  })

  it('leaves objects that are not styles alone', () => {
    expect(check("const chart = { width: 400, color: '#ff00aa' }\nconst user = { name: 'x', top: 3 }")).toEqual([])
  })
})

describe('css-in-js with type arguments and constants', () => {
  const t = readTokens('t.css', ':root {\n  --space-4: 16px;\n}')
  it('reads styled.x<Props>, styled(X)<Props> and .attrs<Props>(), and constants a template uses', () => {
    const source = [
      "const LIFT = 'translateY(-2px)'",
      "const note = 'not css 24px'",
      'const A = styled.article<{ $on: boolean }>`',
      '  padding: 16px;',
      '  transform: ${LIFT};',
      '`',
      'const B = styled(Base)<Props>`padding: 16px;`',
      "const C = styled.a.attrs<{ x: number }>({ target: '_blank' })`padding: 16px;`",
      'console.log(`${note}`)',
    ].join('\n')
    expect(checkFile('A.tsx', source, t, config).map((x) => [x.line, x.found])).toEqual([
      [1, '-2px'],
      [4, '16px'],
      [7, '16px'],
      [8, '16px'],
    ])
  })
})
