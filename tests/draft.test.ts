import { describe, expect, it } from 'vitest'
import { draft } from '../src/core/draft.js'

const css = `:root {
  --brand: #4f46e5;
  --radius: 8px;
}
.btn {
  padding: 8px 16px;
  background: #4f46e5;
  color: #fff;
  border-radius: 8px;
  transition: background 150ms ease;
}
.btn:hover { background: #4338ca; }
.card { padding: 1rem; color: #FFFFFF; border-radius: 12px; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); }
.badge { color: #4338ca; margin: 8px; border-radius: 9999px; }
.modal { box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06); transition: opacity 0.15s; width: 240px; }
`

describe('draft', () => {
  const { tokens, oneOffs, kept } = draft([{ path: 'src/app.css', css }])

  it('drafts a token for each value used twice or more, named by its family and value', () => {
    expect(Object.keys(tokens).sort()).toEqual(['brand', 'color-4338ca', 'color-ffffff', 'duration-150', 'radius', 'shadow-1', 'space-16', 'space-8'])
    // #fff and #FFFFFF, 16px and 1rem, 150ms and 0.15s are the same value
    expect(tokens['color-ffffff'].$value).toBe('#fff')
    expect(tokens['space-16'].$description).toMatch(/^Draft: space used 2 times \(\.btn padding, \.card padding\)\. Rewrite as when to use it/)
    expect(tokens['shadow-1'].$value).toBe('0 1px 2px rgba(0, 0, 0, 0.06)')
  })

  it('keeps the custom properties the project defines by name, and gives them the values they hold', () => {
    expect(kept).toEqual(['--brand', '--radius'])
    expect(tokens.brand.$value).toBe('#4f46e5')
    // #4f46e5 is --brand's; 8px radii are --radius', but 8px of padding is still a space
    expect(tokens['color-4f46e5']).toBeUndefined()
    expect(tokens['radius-8']).toBeUndefined()
    expect(tokens['space-8'].$value).toBe('8px')
  })

  it('leaves out one-offs and layout sizes', () => {
    // 12px and 9999px radii are used once; 240px is a width, not a token family
    expect(tokens['radius-12']).toBeUndefined()
    expect(JSON.stringify(tokens)).not.toContain('240px')
    expect(oneOffs).toBe(2)
    expect(draft([{ path: 'src/app.css', css }], 1).tokens['radius-12'].$value).toBe('12px')
  })
})
