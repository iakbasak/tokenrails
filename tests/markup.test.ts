import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { checkFile } from '../src/core/check.js'

const config = { tokens: 'tokens.css', include: ['src'], exclude: [] as string[], runtime: [] as string[], off: [] as string[] }
const plain = readTokens('tokens.css', ':root {\n  --system: #3b3fd8;\n  --surface: #ffffff;\n  --space-4: 16px;\n}')
const run = (source: string, file = 'Button.tsx', tokens = plain) => checkFile(file, source, tokens, config).map((f) => [f.found, f.suggestion])

describe('components and markup', () => {
  it('catches hand-written values in Tailwind arbitrary classes and suggests the token', () => {
    expect(run('<b className="bg-[#3b3fd8] px-[16px] text-[13px]" />')).toEqual([
      ['bg-[#3b3fd8]', 'bg-[var(--system)]'],
      ['px-[16px]', 'px-[var(--space-4)]'],
      ['text-[13px]', undefined],
    ])
  })

  it('keeps variants on the class it reports', () => {
    expect(run('<b className="hover:md:bg-[#3b3fd8]" />')[0][0]).toBe('hover:md:bg-[#3b3fd8]')
  })

  it('allows arbitrary classes that use tokens', () => {
    expect(run('<b className="bg-[var(--system)] grid-cols-[1fr_2fr] w-[50%]" />')).toEqual([])
  })

  it('catches inline styles, in JSX and in HTML', () => {
    expect(run("<b style={{ color: '#ffffff', padding: 8 }} />")).toEqual([
      ['color: #ffffff', 'var(--surface)'],
      ['padding: 8', undefined],
    ])
    // React adds px to a bare number in sizing properties, but not to opacity or a zero
    expect(run('<b style={{ padding: 16, opacity: 1, margin: 0 }} />')).toEqual([['padding: 16', 'var(--space-4)']])
    expect(run('<b style="padding: 16px">', 'page.html')).toEqual([['padding: 16px', 'var(--space-4)']])
  })

  it('checks <style> blocks in HTML pages and Vue, Svelte and Astro components, at their own lines', () => {
    const page =
      '<html>\n<head>\n<style>\n  .card { padding: 16px; color: #e11d48; }\n  .ok { color: var(--system); }\n</style>\n</head>\n<body style="padding: 16px"></body>\n</html>'
    const found = checkFile('page.html', page, plain, config).map((f) => [f.line, f.found, f.suggestion])
    expect(found).toContainEqual([4, '16px', 'var(--space-4)'])
    expect(found).toContainEqual([4, '#e11d48', undefined])
    expect(found).toContainEqual([8, 'padding: 16px', 'var(--space-4)'])
    expect(found).toHaveLength(3)
    const vue = '<template><b /></template>\n<style scoped>\n.b { margin: 16px }\n</style>'
    expect(checkFile('B.vue', vue, plain, config).map((f) => [f.line, f.found])).toEqual([[3, '16px']])
    // Markup with no style block gets no stylesheet findings
    expect(run('<p>16px and #e11d48 in text</p>', 'page.html')).toEqual([])
  })

  it('suggests Tailwind v4 utilities when tokens are theme variables', () => {
    const theme = readTokens('app.css', '@theme {\n  --color-system: #3b3fd8;\n  --spacing-4: 16px;\n}')
    expect(run('<b className="bg-[#3b3fd8] p-[16px]" />', 'Button.tsx', theme)).toEqual([
      ['bg-[#3b3fd8]', 'bg-system'],
      ['p-[16px]', 'p-4'],
    ])
  })

  it('leaves stylesheet rules out of components, and component rules out of stylesheets', () => {
    expect(run('.a { color: #3b3fd8 }', 'a.css').map((f) => f[0])).toEqual(['#3b3fd8'])
    expect(run('const c = "#3b3fd8"', 'colours.ts')).toEqual([])
  })

  it('catches inline styles written over several lines, at the line of each value', () => {
    const at = (source: string) => checkFile('Card.tsx', source, plain, config).map((f) => [f.line, f.found, f.suggestion])
    expect(at("<b\n  style={{\n    padding: 16,\n    color: '#ffffff',\n  }}\n/>")).toEqual([
      [3, 'padding: 16', 'var(--space-4)'],
      [4, 'color: #ffffff', 'var(--surface)'],
    ])
    // What a template computes is unknown, the rest of the style is not
    expect(at('<b\n  style={{\n    width: `${share * 100}%`,\n    padding: 16,\n  }}\n/>')).toEqual([[4, 'padding: 16', 'var(--space-4)']])
  })

  it('catches a whole shadow and other multi-part values in a class', () => {
    const shadow = readTokens('tokens.css', ':root {\n  --shadow-card: 0 4px 12px rgba(0, 0, 0, 0.15);\n}')
    expect(run('<b className="shadow-[0_4px_12px_rgba(0,0,0,0.15)]" />', 'Card.tsx', shadow)).toEqual([['shadow-[0_4px_12px_rgba(0,0,0,0.15)]', 'shadow-card']])
    expect(run('<b className="grid-cols-[200px_1fr]" />')).toEqual([['grid-cols-[200px_1fr]', undefined]])
    expect(run('<b className="shadow-[var(--shadow_card)]" />')).toEqual([])
  })

  it('does not read comments, and still reads what looks like one in a string or text', () => {
    expect(run('// was bg-[#3b3fd8]\n/* style={{ padding: 16 }} */\n<b>{/* p-[16px] */}</b>')).toEqual([])
    expect(run('<!-- <b style="padding: 16px"> -->\n<script>\n// bg-[#3b3fd8]\n</script>', 'page.html')).toEqual([])
    const found = [['p-[16px]', 'p-[var(--space-4)]']]
    expect(run('<><a href="https://x.dev">it\'s https://x.dev</a> <b className="p-[16px]" /></>')).toEqual(found)
    expect(run('const glob = \'src/**/*\'; const b = <b className="p-[16px]" /> /* end */')).toEqual(found)
    expect(run('const u = `//${`/*`}`; const b = <b className="p-[16px]" /> /* end */')).toEqual(found)
  })
})
