import type { Component } from './components.js'
import type { Config } from './config.js'
import type { Token, TokenSet } from './types.js'

const ref = (t: Token) => t.ref ?? `--${t.name}`

/**
 * The props a component declares in its source, beyond the variants its guideline lists: `open: boolean`,
 * `onClose: () => void`. Read from `interface …Props { … }` in its .tsx/.jsx file, so the agent need not open it.
 */
export function declaredProps(source: string, skip: string[]): string[] {
  const body = source.match(/interface\s+\w*Props\b[^{]*\{([\s\S]*?)\n\}/)?.[1]
  if (!body) return []
  const out: string[] = []
  for (const m of body.matchAll(/^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)(\?)?\s*:\s*(.+?)\s*;?\s*$/gm)) {
    const [, name, optional, type] = m
    if (name === 'children' || name === 'className' || skip.includes(name)) continue
    out.push(`${name}${optional ?? ''}: ${type}`)
  }
  return out
}

/**
 * The whole design system in one short read: every token with its value and usage note, every component with its
 * import, variants and the properties it owns. An agent reads this once instead of the token file and each
 * component's source. Runs of tokens that share one note (palette steps) take one line.
 */
export function brief(set: TokenSet, components: Component[], config: Config, read: (file: string) => string | undefined = () => undefined): string {
  const out: string[] = []
  out.push(
    `Design system: ${set.tokens.length} tokens from ${config.tokens}${components.length ? `, ${components.length} components from ${config.components ?? 'design/components.json'}` : ''}.`,
  )
  out.push("Choose by usage note. Open a component's source only to change it.")
  if (config.css) out.push(`${config.css} is built from ${config.tokens} automatically: never edit it.`)
  if (config.decisions === 'auto') out.push('Autopilot: when nothing fits, add the token or variant to the system yourself and list the decision at the end.')
  out.push('', 'TOKENS (name value: usage)')
  for (let i = 0; i < set.tokens.length;) {
    const t = set.tokens[i]
    let j = i + 1
    while (j < set.tokens.length && t.usage && set.tokens[j].usage === t.usage) j++
    if (j - i > 2)
      out.push(
        `${set.tokens
          .slice(i, j)
          .map((x) => `${ref(x)} ${x.value}`)
          .join(', ')}: ${t.usage}`,
      )
    else
      for (const x of set.tokens.slice(i, j))
        out.push(`${ref(x)} ${x.value}${x.values?.length ? ` (other themes: ${x.values.join(', ')})` : ''}: ${x.usage ?? '(no usage note)'}`)
    i = j
  }
  if (components.length) {
    out.push('', 'COMPONENTS (use as listed; the page must not set what a component owns)')
    for (const c of components) {
      const name = c.class ? `.${c.class}` : `<${c.name}>`
      const parts = [c.import && `from ${c.import}`, c.usage?.replace(/\.$/, '')]
      const props = Object.entries(c.props).map(([p, v]) => `${p}=${v.join('|')}`)
      if (props.length) parts.push(props.join('; '))
      const source = c.files
        .filter((f) => /\.(tsx|jsx|ts)$/.test(f))
        .map(read)
        .find(Boolean)
      const declared = source ? declaredProps(source, Object.keys(c.props)) : []
      if (declared.length) parts.push(`props ${declared.join('; ')}`)
      if (c.modifiers?.length) parts.push(`modifiers: ${c.modifiers.map((m) => `${c.class}--${m}`).join(', ')}`)
      if (c.replaces.length) parts.push(`instead of <${c.replaces.join('>, <')}>`)
      if (c.locked.length) parts.push(`owns ${c.locked.join(', ')}`)
      out.push(`${name} ${parts.filter(Boolean).join('. ')}.`)
    }
  }
  return out.join('\n')
}
