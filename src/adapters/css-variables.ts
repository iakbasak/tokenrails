import type { Adapter, Token } from '../core/types.js'

const COMMENT = /^\/\*\*?\s*(.+?)\s*\*\/$/

/**
 * Custom properties declared in CSS, one per line or several: `--name: value;`. The usage note is a comment on the line above or after the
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
    // Comments blanked at their own place, so a token commented out is not read and notes are found by position
    const css = content.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    for (const m of css.matchAll(/(?<=^|[{};])\s*--([a-z0-9-]+)\s*:([^;{}]*)/gi)) {
      const [whole, name, raw] = m
      if (seen.has(name) || css[m.index + whole.length] === '{' || !raw) continue
      seen.add(name)
      const start = m.index + whole.indexOf('--')
      const after = content.slice(m.index + whole.trimEnd().length).match(/^\s*;?[ \t]*(\/\*.*?\*\/)/)?.[1]
      // The comment on the line above is this token's when it starts its own line, not in `:root { --a: …; --b: …; }`
      const lineStart = content.lastIndexOf('\n', start - 1) + 1
      const above = content.slice(lineStart, start).trim()
        ? undefined
        : content
            .slice(0, Math.max(0, lineStart - 1))
            .split('\n')
            .pop()
            ?.trim()
      tokens.push({ name, value: raw.trim().replace(/\s+/g, ' '), usage: after?.match(COMMENT)?.[1] ?? above?.match(COMMENT)?.[1] })
    }
    const byName = new Map(tokens.map((t) => [t.name, t]))
    const resolve = (value: string, depth = 0): string => {
      const alias = value.match(/^var\(\s*--([a-z0-9-]+)\s*\)$/i)?.[1]
      const target = alias && byName.get(alias)
      return target && depth < 10 ? resolve(target.value, depth + 1) : value
    }
    return { source: `${this.name}: ${path}`, tokens: tokens.map((t) => ({ ...t, value: resolve(t.value) })) }
  },
}
