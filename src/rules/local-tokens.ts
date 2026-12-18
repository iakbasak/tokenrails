import { designLines, withoutVars } from '../core/css.js'
import { refOf } from '../core/suggest.js'
import type { Finding, Rule, Token } from '../core/types.js'
import { checks } from './raw-values.js'

/** A custom property set in a stylesheet: `--motion-fast: 120ms`. */
const DEFINITION = /(--[\w-]+)\s*:\s*([^;{}]+)/g

/**
 * The token to suggest for `--name: value`: the token of that name, else the only token with that value in the name's
 * family (`--text-lead: 16px` takes `text-md`, never `space-4`), or the only one at all when the name is in no family.
 * Otherwise none, rather than a token that only shares the number.
 */
function sameValue(name: string, value: string, all: Token[]): Token | undefined {
  const norm = (v: string) => v.trim().toLowerCase()
  const same = all.filter((t) => norm(t.value) === norm(value))
  const own = name.slice(2)
  const family = own.split('-')[0]
  const exact = same.find((t) => t.name === own)
  if (exact) return exact
  // A name in a family the system has (`--text-…`, `--space-…`) only takes a token from that family
  const families = new Set(all.map((t) => t.name.split('-')[0]))
  const pool = families.has(family) ? same.filter((t) => t.name.split('-')[0] === family) : same
  return pool.length === 1 ? pool[0] : undefined
}

/**
 * A token made up outside the token file. `--motion-fast: 120ms` in a component stylesheet is a raw value with a name:
 * every `var(--motion-fast)` then passes, but the value is still off the system. Custom properties built only from
 * tokens (`--gap: var(--space-2)`, `calc(var(--space-1) * -1)`) stay allowed.
 */
export const localTokens: Rule = {
  id: 'local-tokens',
  files: /\.(css|scss)$/,
  description: 'Custom properties outside the token file may only be built from tokens.',
  check(file, css, tokens) {
    const findings: Finding[] = []
    for (const { line, text } of designLines(css))
      for (const [, name, value] of text.matchAll(DEFINITION)) {
        // The colon keeps the declaration-shaped checks (named colours, font-weight) working on a bare value
        const bare = `: ${withoutVars(value)}`
        const hit = checks.find(([re]) => re.test(bare))
        if (!hit) continue
        const found = bare
          .match(hit[0])![0]
          .replace(/^:\s*|\($/g, '')
          .trim()
        const token = sameValue(name, value, tokens.tokens)
        findings.push({
          file,
          line,
          rule: this.id,
          message: `${name} sets ${hit[1]} ${found} outside the token file; add it there with a usage note`,
          found: `${name}: ${value.trim()}`,
          suggestion: token ? refOf(token) : undefined,
        })
      }
    return findings
  },
}
