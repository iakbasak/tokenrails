import { declaredProps, type Component } from './components.js'
export { declaredProps }
import type { Config } from './config.js'
import type { Token, TokenSet } from './types.js'

const ref = (t: Token) => t.ref ?? `--${t.name}`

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
  // Said in both modes: an agent that can't find .tokenrails.json (rg skips dot files) stopped to ask about every gap
  out.push(
    config.decisions === 'auto'
      ? 'Decisions: auto. When nothing fits, add the token or variant to the system yourself and list the decision at the end.'
      : 'Decisions: ask (the default). Use existing tokens first. Where the task needs something the system lacks, add it with a usage note (npx tokenrails add), go on, and list it at the end. Ask only when the person asked for an exact value or component the system lacks.',
  )
  out.push('', `TOKENS (name value: usage; to add one: npx tokenrails add <name> <value> "<usage>")`)
  // A large system's tokens without notes (Primer's per-component `--button-*`) take one line a group: the agent
  // chooses by notes, and listing hundreds of them would cost every run more than it helps
  const group = (t: Token) => t.name.split('-')[0]
  const silent = new Map<string, Token[]>()
  for (const t of set.tokens) if (!t.usage) silent.set(group(t), [...(silent.get(group(t)) ?? []), t])
  const folded = new Set(set.tokens.length > 200 ? [...silent].filter(([, list]) => list.length > 5).map(([g]) => g) : [])
  const tokens = set.tokens.filter((t) => t.usage || !folded.has(group(t)))
  for (let i = 0; i < tokens.length;) {
    const t = tokens[i]
    let j = i + 1
    while (j < tokens.length && t.usage && tokens[j].usage === t.usage) j++
    if (j - i > 2)
      out.push(
        `${tokens
          .slice(i, j)
          .map((x) => `${ref(x)} ${x.value}`)
          .join(', ')}: ${t.usage}`,
      )
    else
      for (const x of tokens.slice(i, j))
        out.push(`${ref(x)} ${x.value}${x.values?.length ? ` (other themes: ${x.values.join(', ')})` : ''}: ${x.usage ?? '(no usage note)'}`)
    i = j
  }
  for (const g of folded) {
    const list = silent.get(g)!
    out.push(
      `${list[0].ref ? g : `--${g}`}-* ${list.length} more without usage notes (e.g. ${ref(list[0])}); look them up in ${config.tokens} only if the notes above don't cover it`,
    )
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
      const declared = c.api ?? (source ? declaredProps(source, Object.keys(c.props)) : [])
      if (declared.length) parts.push(`props ${declared.join('; ')}`)
      if (c.modifiers?.length) parts.push(`modifiers: ${c.modifiers.map((m) => `${c.class}--${m}`).join(', ')}`)
      if (c.replaces.length) parts.push(`instead of <${c.replaces.join('>, <')}>`)
      if (c.locked.length) parts.push(`owns ${c.locked.join(', ')}`)
      if (c.example) parts.push(`e.g. ${c.example}`)
      out.push(`${name} ${parts.filter(Boolean).join('. ')}${c.example ? '' : '.'}`)
    }
  }
  return out.join('\n')
}
