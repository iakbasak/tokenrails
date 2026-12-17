import type { Adapter, TokenSet } from '../core/types.js'
import { claudeDesignSystem } from './claude-design-system.js'
import { cssVariables } from './css-variables.js'
import { dtcg } from './dtcg.js'

/** In order of preference. A new source is one more adapter here; nothing else changes. */
export const adapters: Adapter[] = [claudeDesignSystem, dtcg, cssVariables]

export function readTokens(path: string, content: string): TokenSet {
  const adapter = adapters.find((a) => a.accepts(path, content))
  if (!adapter) throw new Error(`No adapter can read ${path}. Supported: ${adapters.map((a) => a.name).join(', ')}.`)
  return adapter.read(path, content)
}
