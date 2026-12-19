import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface Config {
  /** The file tokens are read from: tokens.json (DTCG or a Claude Design System) or a CSS file of custom properties. */
  tokens: string
  /** Component guidelines: which components exist, what they replace, their variants and what they own. Default design/components.json. */
  components?: string
  /** The CSS custom properties compiled from `tokens` (`tokenrails build`), rebuilt by the hook when the token file changes. */
  css?: string
  /** Folders to check, relative to the project. */
  include: string[]
  /** Files or folders to skip, relative to the project: generated token output, vendor CSS, shadcn/ui's components. */
  exclude: string[]
  /** Custom properties set at runtime (inline, from data), not tokens. */
  runtime: string[]
  /** Rule ids to switch off. */
  off: string[]
  /**
   * What the agent does when the user asks for a value the system doesn't have: `ask` the user (the default), or
   * decide on its own (`auto`, autopilot): use the nearest token that fits, or add a token, and list what it decided.
   */
  decisions?: 'ask' | 'auto'
}

export const CONFIG_FILE = '.tokenrails.json'
export const defaults: Config = { tokens: 'design/tokens.json', include: ['src'], exclude: [], runtime: [], off: [] }

export function loadConfig(cwd: string): Config {
  const path = join(cwd, CONFIG_FILE)
  if (!existsSync(path)) return defaults
  return { ...defaults, ...(JSON.parse(readFileSync(path, 'utf8')) as Partial<Config>) }
}
