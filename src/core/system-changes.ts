import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readTokens } from '../adapters/index.js'
import { COMPONENTS_FILE } from './components.js'
import type { Config } from './config.js'
import type { Token } from './types.js'

/**
 * What a change did to the design system itself: tokens and component guidelines added, changed or removed since a
 * git ref. An agent can quiet a finding by changing the system (a new token, or a component that now lists the
 * agent's own file as exempt), so a person should see every such change: at the end of the agent's turn and on the
 * pull request.
 */
export function systemChanges(cwd: string, config: Config, ref: string): string[] {
  const out: string[] = []
  const before = (path: string): string | undefined => {
    // ./path is read from the working directory, which can be below the repository root
    const r = spawnSync('git', ['show', `${ref}:./${path}`], { cwd, encoding: 'utf8' })
    return r.status === 0 ? r.stdout : undefined
  }
  const now = (path: string): string | undefined => (existsSync(join(cwd, path)) ? readFileSync(join(cwd, path), 'utf8') : undefined)
  // Outside a git repository there is nothing to compare with
  if (spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], { cwd }).status !== 0) return out

  const tokenFile = config.tokens
  const [oldTokens, newTokens] = [before(tokenFile), now(tokenFile)]
  if (oldTokens !== newTokens) out.push(...diffTokens(parseTokens(tokenFile, oldTokens), parseTokens(tokenFile, newTokens)))

  const componentFile = config.components ?? COMPONENTS_FILE
  const [oldComponents, newComponents] = [before(componentFile), now(componentFile)]
  if (oldComponents !== newComponents) out.push(...diffComponents(parseJson(oldComponents), parseJson(newComponents)))
  return out
}

function parseTokens(path: string, content: string | undefined): Token[] {
  if (content === undefined) return []
  try {
    return readTokens(path, content).tokens
  } catch {
    return []
  }
}

function parseJson(content: string | undefined): Record<string, unknown> {
  if (content === undefined) return {}
  try {
    return JSON.parse(content)
  } catch {
    return {}
  }
}

export function diffTokens(before: Token[], after: Token[]): string[] {
  const old = new Map(before.map((t) => [t.name, t]))
  const now = new Map(after.map((t) => [t.name, t]))
  const out: string[] = []
  for (const t of after) {
    const o = old.get(t.name)
    if (!o) out.push(`token added: --${t.name} ${t.value}${t.usage ? ` (${t.usage})` : ', with no usage note'}`)
    else if (o.value !== t.value) out.push(`token changed: --${t.name} ${o.value} → ${t.value}`)
    else if ((o.usage ?? '') !== (t.usage ?? '')) out.push(`token note changed: --${t.name}`)
  }
  for (const t of before) if (!now.has(t.name)) out.push(`token removed: --${t.name}`)
  return out
}

export function diffComponents(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const names = (o: Record<string, unknown>) => Object.keys(o).filter((n) => !n.startsWith('$'))
  const out: string[] = []
  for (const name of names(after)) {
    if (!(name in before)) {
      out.push(`component added: ${name}`)
      continue
    }
    const [o, n] = [(before[name] ?? {}) as Record<string, unknown>, (after[name] ?? {}) as Record<string, unknown>]
    const fields = [...new Set([...Object.keys(o), ...Object.keys(n)])].filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k]))
    if (!fields.length) continue
    // files and parts take elements and files out of the component's rules: say what they now leave alone
    const loosened = (['files', 'parts'] as const).flatMap((k) => {
      const added = asList(n[k]).filter((x) => !asList(o[k]).includes(x))
      return added.length ? [`${k} now ${k === 'files' ? 'exempts' : 'owns'} ${added.join(', ')}`] : []
    })
    out.push(`component changed: ${name} (${fields.join(', ')})${loosened.length ? `: ${loosened.join('; ')}` : ''}`)
  }
  for (const name of names(before)) if (!(name in after)) out.push(`component removed: ${name}`)
  return out
}

const asList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : [])
