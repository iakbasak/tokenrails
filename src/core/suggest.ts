import type { Token, TokenSet } from './types.js'

/** How a stylesheet or inline style refers to a token: `var(--space-4)`, or `theme('spacing.4')` for a Tailwind v3 config. */
export const refOf = (token: Token) => token.ref ?? `var(--${token.name})`

/** Token name prefixes that fit a CSS property, most specific first. */
const families: [RegExp, string[]][] = [
  [/font-size/, ['text-', 'font-size-']],
  [/line-height/, ['leading-']],
  [/letter-spacing/, ['tracking-']],
  [/font-weight/, ['weight-', 'font-weight-']],
  [/z-index/, ['z-']],
  [/opacity/, ['opacity-']],
  [/radius/, ['radius-']],
  [/shadow/, ['shadow-']],
  [/transition|animation|duration|delay/, ['duration-', 'delay-']],
  [/(padding|margin|gap|inset|top|right|bottom|left|width|height)/, ['space-', 'spacing-', 'size-']],
  [/(color|background|border|fill|stroke|outline)/, ['color-', '']],
]

/**
 * A token whose value is exactly what was written, so the fix is a rename, not a decision.
 * The property decides which family to look in: 16px in `padding` is a space token, in `font-size` a text token.
 * Unitless numbers (weights, z-indexes) are only suggested from their own family, never across families.
 */
export function suggestToken(found: string, property: string, tokens: TokenSet): Token | undefined {
  const norm = (v: string) => v.trim().toLowerCase()
  const same = tokens.tokens.filter((t) => norm(t.value) === norm(found))
  if (!same.length) return undefined
  const prefixes = families.find(([re]) => re.test(property))?.[1]
  // A known property only takes a token from its own family: 16px in font-size is never a space token
  if (prefixes) return prefixes.map((p) => same.find((t) => t.name.startsWith(p))).find(Boolean)
  return /^-?[\d.]+$/.test(found) ? undefined : same[0]
}
