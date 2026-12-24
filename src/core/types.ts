import type { Component } from './components.js'

/** One design token: a name, its value, and the note that says where it belongs. */
export interface Token {
  name: string
  value: string
  /** The token's value in its other themes (dark mode), when it has them. */
  values?: string[]
  /** The hex a colour outside sRGB (`oklch(…)`, `color(display-p3 …)`) gives as its fallback: written by hand, it is this token too. */
  hex?: string
  /** Where the token is used and, for text colours, its contrast. Agents choose tokens by this, not by name. */
  usage?: string
  /** The utility suffix when the token comes from a Tailwind v3 config: `primary-500` for `bg-primary-500`, empty for a DEFAULT. */
  utility?: string
  /** How a stylesheet refers to the token, when it is not `var(--name)`: `theme('colors.primary.500')` for Tailwind v3. */
  ref?: string
}

export interface TokenSet {
  /** Which adapter read the tokens, and from where. */
  source: string
  tokens: Token[]
  /**
   * The spacing keys a Tailwind v3 config allows, when `theme.spacing` replaces Tailwind's scale rather than extending it:
   * then `p-5` is a class that doesn't exist in this system.
   */
  spacingScale?: string[]
}

/** Something in a stylesheet that is off the system. */
export interface Finding {
  file: string
  line: number
  rule: string
  message: string
  /** The exact text that broke the rule. */
  found: string
  /** The token to use instead, when one matches. */
  suggestion?: string
  /** What the agent needs to use the suggestion without opening more files: a component's usage note and props. */
  detail?: string
}

/** Reads tokens from one kind of source: CSS variables, DTCG, a Claude Design System, Tailwind, Figma. */
export interface Adapter {
  name: string
  /** True when this adapter can read the given file. */
  accepts(path: string, content: string): boolean
  read(path: string, content: string): TokenSet
}

/** One check. Rules are independent, so a team can switch any off or add its own. */
export interface Rule {
  id: string
  description: string
  /** The files this rule reads: stylesheets, or markup and components. */
  files: RegExp
  check(file: string, css: string, tokens: TokenSet, options: { runtime: string[]; components?: Component[] }): Finding[]
}
