import { designLines } from '../core/css.js'
import type { Finding, Rule } from '../core/types.js'

export const undefinedVariable: Rule = {
  id: 'undefined-variable',
  files: /\.(css|scss)$/,
  description: 'Every var(--name) must be a token, or a custom property the stylesheet sets itself.',
  check(file, css, tokens, options) {
    // Tailwind v3 tokens are not CSS variables, so var(--color-primary) is undefined there too
    const known = new Set([...tokens.tokens.filter((t) => !t.ref).map((t) => t.name), ...options.runtime])
    for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) known.add(m[1].slice(2))
    const findings: Finding[] = []
    for (const { line, text } of designLines(css))
      for (const m of text.matchAll(/var\(--([\w-]+)/g))
        if (!known.has(m[1])) findings.push({ file, line, rule: this.id, message: `--${m[1]} is not a token`, found: `var(--${m[1]})` })
    return findings
  },
}
