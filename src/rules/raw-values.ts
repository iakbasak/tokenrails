import { designLines, isDefinition, withoutVars } from '../core/css.js'
import type { Finding, Rule, TokenSet } from '../core/types.js'

const checks: [RegExp, string][] = [
  [/#[0-9a-f]{3,8}\b/i, 'hex colour'],
  [/\b(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i, 'colour function'],
  [/:\s*[^;]*\b(white|black|red|blue|green|gray|grey)\b/i, 'named colour'],
  [/-?\d*\.?\d+(px|rem|em|pt|ms|s|deg|turn|cqi|cqw|ch)\b/, 'raw length, time or angle'],
  [/font-weight:\s*\d+/, 'raw font weight'],
  [/opacity:\s*0?\.\d+/, 'raw opacity'],
  [/z-index:\s*[2-9]\d*/, 'raw z-index'],
]

/** Token name prefixes that fit a CSS property, most specific first. */
const families: [RegExp, string[]][] = [
  [/font-size/, ['text-']],
  [/line-height/, ['leading-']],
  [/letter-spacing/, ['tracking-']],
  [/font-weight/, ['weight-']],
  [/z-index/, ['z-']],
  [/opacity/, ['opacity-']],
  [/radius/, ['radius-']],
  [/shadow/, ['shadow-']],
  [/transition|animation|duration|delay/, ['duration-', 'delay-']],
  [/(padding|margin|gap|inset|top|right|bottom|left)/, ['space-']],
  [/(color|background|border|fill|stroke|outline)/, ['']],
]

/**
 * A token whose value is exactly what was written, so the fix is a rename, not a decision.
 * The property decides which family to look in: 16px in `padding` is a space token, in `font-size` a text token.
 * Unitless numbers (weights, z-indexes) are only suggested from their own family, never across families.
 */
function match(found: string, declaration: string, tokens: TokenSet) {
  const norm = (v: string) => v.trim().toLowerCase()
  const same = tokens.tokens.filter((t) => norm(t.value) === norm(found))
  if (!same.length) return undefined
  const prop = declaration.split(':')[0]
  const prefixes = families.find(([re]) => re.test(prop))?.[1]
  // A known property only takes a token from its own family: 16px in font-size is never a space token
  if (prefixes) return prefixes.map((p) => same.find((t) => t.name.startsWith(p))).find(Boolean)
  return /^-?[\d.]+$/.test(found) ? undefined : same[0]
}

export const rawValues: Rule = {
  id: 'raw-values',
  description: 'Colours, sizes, durations, angles, weights, opacities and z-indexes must be tokens.',
  check(file, css, tokens) {
    const findings: Finding[] = []
    for (const { line, text } of designLines(css)) {
      if (isDefinition(text)) continue
      const bare = withoutVars(text)
      for (const [re, what] of checks) {
        // Every occurrence on the line, so `padding: 16px; font-size: 16px` reports both
        for (const m of bare.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
          const found = m[0].replace(/^:\s*|font-weight:\s*|opacity:\s*|z-index:\s*/g, '').trim()
          const declaration = bare.slice(0, m.index).split(/[;{]/).pop() + m[0]
          const token = match(found, declaration.trim(), tokens)
          findings.push({
            file,
            line,
            rule: this.id,
            message: `${what} ${found} in \`${declaration.trim().replace(/\s+/g, ' ')}\``,
            found,
            suggestion: token ? `var(--${token.name})` : undefined,
          })
        }
      }
    }
    return findings
  },
}
