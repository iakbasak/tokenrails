import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { buildCss } from '../src/core/build.js'

describe('build', () => {
  it('writes one custom property per token', () => {
    const set = readTokens('t.json', JSON.stringify({ color: { tokens: [{ name: 'ink', value: '#111111', usage: 'Text.' }] } }))
    expect(buildCss(set, 't.json')).toBe('/* Compiled from t.json by tokenrails build. Do not edit. */\n:root {\n  --ink: #111111;\n}\n')
  })

  it('refuses what it would get wrong: CSS sources, Tailwind configs and themed tokens', () => {
    expect(() => buildCss(readTokens('t.css', ':root { --ink: #111; }'), 't.css')).toThrow(/CSS already/)
    const themed = {
      color: { themes: [{ id: 'light' }, { id: 'dark' }], tokens: [{ name: 'ink', value: { light: '#111111', dark: '#eeeeee' }, usage: 'Text.' }] },
    }
    expect(() => buildCss(readTokens('t.json', JSON.stringify(themed)), 't.json')).toThrow(/themes/)
  })
})
