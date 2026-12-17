import type { Finding, TokenSet } from '../core/types.js'

/** Tokens without a usage note. Agents pick tokens by their note, so a token without one gets guessed at. */
export function missingUsage(tokens: TokenSet): Finding[] {
  return tokens.tokens
    .filter((t) => !t.usage?.trim())
    .map((t) => ({ file: tokens.source, line: 0, rule: 'missing-usage', message: `${t.ref ?? `--${t.name}`} has no usage note`, found: t.name }))
}
