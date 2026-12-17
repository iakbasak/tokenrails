import type { Adapter, Token } from '../core/types.js'

type Node = { $value?: unknown; $description?: string; [key: string]: unknown }

/** W3C Design Tokens (DTCG) JSON: nested groups, `$value` and `$description`. Names become `group-name`. */
export const dtcg: Adapter = {
  name: 'dtcg',
  accepts: (path, content) => path.endsWith('.json') && content.includes('"$value"'),
  read(path, content) {
    const tokens: Token[] = []
    const walk = (node: Node, trail: string[]) => {
      if (node.$value !== undefined) {
        tokens.push({ name: trail.join('-'), value: String(node.$value), usage: node.$description })
        return
      }
      for (const [key, child] of Object.entries(node)) if (!key.startsWith('$') && child && typeof child === 'object') walk(child as Node, [...trail, key])
    }
    walk(JSON.parse(content) as Node, [])
    return { source: `${this.name}: ${path}`, tokens }
  },
}
