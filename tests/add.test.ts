import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { addToken } from '../src/core/add.js'

const ok = (r: { content: string } | { error: string }) => {
  if ('error' in r) throw new Error(r.error)
  return r.content
}

describe('add', () => {
  it('refuses a copy of a token the system has, and names the token a raw colour in the value repeats', () => {
    const css = ':root {\n  --indigo-200: #c7d2fe; /* Focus rings and selected rows. */\n  --space-1: 4px;\n}\n'
    const copy = addToken('tokens.css', css, 'focus', '#C7D2FE', 'Focus.')
    expect('error' in copy && copy.error).toContain('already has #C7D2FE as var(--indigo-200) (Focus rings and selected rows.)')
    const ring = addToken('tokens.css', css, 'ring-focus', '0 0 0 3px #c7d2fe', 'Focus ring.')
    expect('note' in ring && ring.note).toContain('repeats #c7d2fe, which the system has as var(--indigo-200)')
    expect(ok(ring)).toContain('--ring-focus: 0 0 0 3px #c7d2fe;')
    // A colour the system doesn't have, and a value that isn't a colour, add with no note
    expect(addToken('tokens.css', css, 'ring-alert', '0 0 0 3px #fecaca', 'Error ring.')).not.toHaveProperty('note', expect.any(String))
    expect(addToken('tokens.css', css, 'motion-fast', '160ms', 'Hover.')).not.toHaveProperty('note', expect.any(String))
  })

  const family = JSON.stringify(
    {
      color: { tokens: [{ name: 'accent', value: '#4338ca', usage: 'Buttons.' }] },
      spacing: { tokens: [{ name: 'space-1', value: '4px', usage: 'Tight gaps.' }] },
    },
    null,
    2,
  )

  it('adds to the family whose tokens share the first name part, or a new family, in a Claude Design System file', () => {
    const one = ok(addToken('tokens.json', family, 'space-12', '48px', 'Section padding.'))
    const json = JSON.parse(one)
    expect(json.spacing.tokens.at(-1)).toEqual({ name: 'space-12', value: '48px', usage: 'Section padding.' })
    const two = ok(addToken('tokens.json', one, 'motion-fast', '180ms', 'Hover and small state changes.'))
    expect(JSON.parse(two).motion.tokens).toEqual([{ name: 'motion-fast', value: '180ms', usage: 'Hover and small state changes.' }])
    expect(readTokens('tokens.json', two).tokens.find((t) => t.name === 'motion-fast')?.usage).toBe('Hover and small state changes.')
  })

  it('adds to a DTCG file under the deepest group that exists', () => {
    const dtcg = JSON.stringify({ space: { '1': { $value: '4px', $description: 'Tight.' } } }, null, 2)
    const out = ok(addToken('tokens.json', dtcg, 'space-12', '48px', 'Sections.'))
    expect(JSON.parse(out).space['12']).toEqual({ $value: '48px', $description: 'Sections.' })
    expect(readTokens('tokens.json', out).tokens.map((t) => t.name)).toContain('space-12')
  })

  it('adds a custom property after the last one, with its note on the same line', () => {
    const css = ':root {\n  --space-1: 4px; /* Tight. */\n  --accent: #4338ca;\n}\n.dark { --accent: #818cf8; }\n'
    const out = ok(addToken('tokens.css', css, '--motion-fast', '180ms', 'Hover.'))
    expect(out).toContain('  --accent: #4338ca;\n  --motion-fast: 180ms; /* Hover. */\n}')
    expect(readTokens('tokens.css', out).tokens.find((t) => t.name === 'motion-fast')).toMatchObject({ value: '180ms', usage: 'Hover.' })
  })

  it('refuses a name already in the system, a bad name, or no usage note', () => {
    expect(addToken('tokens.json', family, 'accent', '#000', 'x')).toEqual({ error: 'accent is already in the system.' })
    expect('error' in addToken('tokens.json', family, 'has space', '1px', 'x')).toBe(true)
    expect('error' in addToken('tokens.json', family, 'motion-fast', '180ms', ' ')).toBe(true)
  })
})
