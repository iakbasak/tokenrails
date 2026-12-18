import type { Adapter, Token } from '../core/types.js'

const COMMENT = /^\/\*\*?\s*(.+?)\s*\*\/$/

/**
 * Custom properties declared in CSS: `--name: value;`. The usage note is a comment on the line above or after the
 * declaration on the same line, as Primer writes them: `--space-sm: 0.5rem; /** Default spacing … *\/`.
 * A name declared again (the same theme under a media query) keeps its first value. A value that is only another
 * property, `var(--base-size-16)`, is resolved to what it ends up as, so 16px in a stylesheet finds the token.
 */
export const cssVariables: Adapter = {
  name: 'css-variables',
  accepts: (path) => path.endsWith('.css'),
  read(path, content) {
    const tokens: Token[] = []
    const seen = new Set<string>()
    const lines = content.split('\n')
    lines.forEach((line, i) => {
      const m = line.match(/^\s*--([a-z0-9-]+)\s*:\s*([^;]+);\s*(.*)$/i)
      if (!m || seen.has(m[1])) return
      seen.add(m[1])
      const note = m[3].match(COMMENT)?.[1] ?? lines[i - 1]?.trim().match(COMMENT)?.[1]
      tokens.push({ name: m[1], value: m[2].trim(), usage: note })
    })
    const byName = new Map(tokens.map((t) => [t.name, t]))
    const resolve = (value: string, depth = 0): string => {
      const alias = value.match(/^var\(\s*--([a-z0-9-]+)\s*\)$/i)?.[1]
      const target = alias && byName.get(alias)
      return target && depth < 10 ? resolve(target.value, depth + 1) : value
    }
    return { source: `${this.name}: ${path}`, tokens: tokens.map((t) => ({ ...t, value: resolve(t.value) })) }
  },
}
