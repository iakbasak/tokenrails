import type { Adapter, Token } from '../core/types.js'

/** Custom properties declared in CSS: `--name: value;`, with an optional `/* usage *\/` comment on the line above. */
export const cssVariables: Adapter = {
  name: 'css-variables',
  accepts: (path) => path.endsWith('.css'),
  read(path, content) {
    const tokens: Token[] = []
    const lines = content.split('\n')
    lines.forEach((line, i) => {
      const m = line.match(/^\s*--([a-z0-9-]+)\s*:\s*([^;]+);/i)
      if (!m) return
      const note = lines[i - 1]?.match(/^\s*\/\*\s*(.+?)\s*\*\/\s*$/)
      tokens.push({ name: m[1], value: m[2].trim(), usage: note?.[1] })
    })
    return { source: `${this.name}: ${path}`, tokens }
  },
}
