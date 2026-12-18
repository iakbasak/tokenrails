import type { Adapter, Token } from '../core/types.js'

type Family = { themes?: { id: string }[]; tokens?: { name: string; value: string | Record<string, string>; usage?: string }[] }

/** A Claude Design System's tokens.json: families (`color`, `spacing`, …) each holding `tokens` with `name`, `value`, `usage`. */
export const claudeDesignSystem: Adapter = {
  name: 'claude-design-system',
  accepts: (path, content) => path.endsWith('.json') && /"tokens"\s*:\s*\[/.test(content) && content.includes('"usage"'),
  read(path, content) {
    const json = JSON.parse(content) as Record<string, Family>
    const tokens: Token[] = []
    for (const family of Object.values(json)) {
      if (!family || typeof family !== 'object' || !Array.isArray(family.tokens)) continue
      const theme = family.themes?.[0]?.id
      for (const t of family.tokens) {
        const value = typeof t.value === 'string' ? t.value : ((theme && t.value[theme]) ?? Object.values(t.value)[0])
        const others = typeof t.value === 'string' ? [] : Object.values(t.value).filter((v) => v !== value)
        tokens.push({ name: t.name, value, usage: t.usage, ...(others.length ? { values: others } : {}) })
      }
    }
    // Font stacks live under type.families and compile to --font-<key>
    const families = (json.type as unknown as { families?: Record<string, string> } | undefined)?.families ?? {}
    for (const [key, stack] of Object.entries(families)) tokens.push({ name: `font-${key}`, value: stack, usage: `Font family: ${key}.` })
    return { source: `${this.name}: ${path}`, tokens }
  },
}
