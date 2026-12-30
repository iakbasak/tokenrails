import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'

describe('adapters', () => {
  it('reads a Claude Design System tokens.json, with usage notes', () => {
    const json = JSON.stringify({ color: { themes: [{ id: 'light' }], tokens: [{ name: 'ink', value: { light: '#121212' }, usage: 'Body text.' }] } })
    const set = readTokens('tokens.json', json)
    expect(set.source).toMatch(/^claude-design-system/)
    expect(set.tokens).toEqual([{ name: 'ink', value: '#121212', usage: 'Body text.' }])
  })

  it('reads W3C DTCG tokens, naming nested groups with hyphens', () => {
    const json = JSON.stringify({ color: { brand: { primary: { $value: '#b3122e', $description: 'Default banner ground.' } } } })
    const set = readTokens('tokens.json', json)
    expect(set.source).toMatch(/^dtcg/)
    expect(set.tokens).toEqual([{ name: 'color-brand-primary', value: '#b3122e', usage: 'Default banner ground.' }])
  })

  it('reads CSS custom properties, taking the comment above as the usage note', () => {
    const set = readTokens('tokens.css', ':root {\n  /* Body text */\n  --ink: #121212;\n  --space-4: 16px;\n}')
    expect(set.tokens).toEqual([
      { name: 'ink', value: '#121212', usage: 'Body text' },
      { name: 'space-4', value: '16px', usage: undefined },
    ])
  })

  it('reads a usage note after the declaration, keeps the first of a repeated name, and resolves aliases', () => {
    const css = [
      ':root {',
      '  --base-size-16: 1rem;',
      '  --space-lg: var(--base-size-16); /** Spacious spacing for major layout divisions. */',
      '  --gap: var(--space-lg); /* Between cards */',
      '  --ink: var(--not-here);',
      '}',
      '@media (prefers-color-scheme: dark) { :root {',
      '  --space-lg: 2rem;',
      '} }',
    ].join('\n')
    expect(readTokens('primer.css', css).tokens).toEqual([
      { name: 'base-size-16', value: '1rem', usage: undefined },
      { name: 'space-lg', value: '1rem', usage: 'Spacious spacing for major layout divisions.' },
      { name: 'gap', value: '1rem', usage: 'Between cards' },
      { name: 'ink', value: 'var(--not-here)', usage: undefined },
    ])
  })

  it('reads CSS tokens written on one line, over several lines, and without the last semicolon', () => {
    const read = (css: string) => readTokens('tokens.css', css).tokens.map((t) => [t.name, t.value, t.usage])
    expect(read('/* Theme */\n:root { --space-6: 24px; --ink: #1c1c28; }')).toEqual([
      ['space-6', '24px', undefined],
      ['ink', '#1c1c28', undefined],
    ])
    expect(read(':root{--space-6:24px;--ink:#1c1c28}')).toEqual([
      ['space-6', '24px', undefined],
      ['ink', '#1c1c28', undefined],
    ])
    expect(read(':root { --a: 1px; /* Hairlines. */ --b: 2px /* Rings. */ }')).toEqual([
      ['a', '1px', 'Hairlines.'],
      ['b', '2px', 'Rings.'],
    ])
    expect(read(':root {\n  /* Cards. */\n  --shadow:\n    0 1px 2px red,\n    0 2px 4px red;\n}')).toEqual([
      ['shadow', '0 1px 2px red, 0 2px 4px red', 'Cards.'],
    ])
    // Uses and commented-out declarations are not tokens
    expect(read('/* --old: 1px; */\n.a { color: var(--ink); }')).toEqual([])
  })

  it('says which sources it supports when none fits', () => {
    expect(() => readTokens('tokens.yaml', 'ink: red')).toThrow(/Supported: claude-design-system, dtcg, tailwind-v3, css-variables/)
  })
})
