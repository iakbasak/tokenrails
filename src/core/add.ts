import { readTokens } from '../adapters/index.js'
import { isDtcgToken, isStableFormat, readDtcg, toDtcg } from './dtcg.js'
import { nearestTokens, normalize, refOf, suggestToken } from './suggest.js'
import type { Token, TokenSet } from './types.js'

/**
 * `tokenrails add <name> <value> "<usage>"`: one new token, written into the token file in its own format.
 *
 * Agents add what the system lacks by editing the token file. In a real Codex run that edit failed (the patch was
 * written from brief's shortened lines and didn't match the file) and the agent stopped; in another it left the
 * findings for the person rather than touch the file. A command is one call an agent gets right.
 */

/** Where a token goes: a JSON family / DTCG group / CSS block. Returns the new file content, or an error to show. */
export function addToken(path: string, content: string, name: string, value: string, usage: string): { content: string } | { error: string } {
  name = name.replace(/^--/, '')
  if (!/^[a-z][a-z0-9-]*$/i.test(name)) return { error: `"${name}" is not a token name: use letters, digits and dashes, like motion-fast.` }
  if (!usage.trim()) return { error: 'Give the token a usage note (where it goes), so agents can choose it: tokenrails add <name> <value> "<usage>".' }
  const existing = safeTokens(path, content)
  // The same value under a second name is a copy: two tokens that drift apart the first time one changes
  const same = existing.find((t) => t.name !== name && normalize(t.value) === normalize(value))
  if (same)
    return {
      error: `the system already has ${value} as ${refOf(same)}${same.usage ? ` (${same.usage})` : ''}. Use it instead of adding a copy; if it is meant for something else, say so in its usage note.`,
    }
  if (path.endsWith('.json')) {
    const json = JSON.parse(content) as Record<string, unknown>
    const indent = /^\{\n([ \t]+)"/.exec(content)?.[1] ?? '  '
    const error = content.includes('"$value"') ? addDtcg(json, name, value, usage, isStableFormat(content)) : addFamily(json, name, value, usage)
    if (error) return { error }
    const out = JSON.stringify(json, null, indent) + '\n'
    // A colour's components stay on one line where the file has them so, or adding one token would rewrite every colour
    return {
      content: /\[ ?-?[\d.]+,/.test(content)
        ? out.replace(/\[\n\s*((?:(?:-?[\d.e+-]+|"none"),?\s*)+)\]/g, (_, n) => `[${n.trim().replace(/\s+/g, ' ')}]`)
        : out,
    }
  }
  if (/\.(s?css)$/.test(path)) return addCss(content, name, value, usage)
  return { error: `tokenrails add writes JSON (tokens.json, DTCG) and CSS token files; add ${name} to ${path} by hand.` }
}

/** The tokens already in the file, or none when it can't be read (add then writes as before). */
function safeTokens(path: string, content: string): Token[] {
  try {
    return readTokens(path, content).tokens
  } catch {
    return []
  }
}

type Family = { themes?: unknown[]; tokens?: { name: string; value: unknown; usage?: string }[] }

/** A Claude Design System tokens.json: the family whose tokens share the name's first part, or a new one named by it. */
function addFamily(json: Record<string, unknown>, name: string, value: string, usage: string): string | undefined {
  const families = Object.entries(json).filter((e): e is [string, Family] => !!e[1] && typeof e[1] === 'object' && Array.isArray((e[1] as Family).tokens))
  if (families.some(([, f]) => f.tokens!.some((t) => t.name === name))) return `${name} is already in the system.`
  const head = name.split('-')[0]
  const home = families.find(([, f]) => f.tokens!.some((t) => t.name.split('-')[0] === head)) ?? families.find(([key]) => key === head)
  if (home) home[1].tokens!.push({ name, value, usage })
  else json[head] = { tokens: [{ name, value, usage }] }
  return undefined
}

/**
 * DTCG: `motion-fast` goes to motion.fast, under the longest group that already exists. In a file of the stable 2025.10
 * format (`stable`) the value is written as its objects, with the `$type` they need unless the group gives it.
 */
function addDtcg(json: Record<string, unknown>, name: string, value: string, usage: string, stable: boolean): string | undefined {
  const parts = name.split('-')
  let node = json
  let i = 0
  let type = json.$type
  while (i < parts.length - 1 && node[parts[i]] && typeof node[parts[i]] === 'object' && !isDtcgToken(node[parts[i]])) {
    node = node[parts[i++]] as Record<string, unknown>
    type = node.$type ?? type
  }
  const key = parts.slice(i).join('-')
  const tokens = readDtcg(json)
  if (node[key] || tokens.some((t) => t.name === name)) return `${name} is already in the system.`
  if (!stable) {
    node[key] = { $value: value, $description: usage }
    return undefined
  }
  const data = toDtcg(name, value, tokens, typeof type === 'string' ? type : undefined)
  if (!data)
    return `the token file is in the Design Tokens 2025.10 format, which tokenrails can't write ${value} in. It takes colours, sizes in px or rem, times in ms or s, numbers, font names, cubic-bezier() and shadows; refer to a token the system has with var(--name).`
  node[key] = { ...(data.type && data.type !== type ? { $type: data.type } : {}), $value: data.value, $description: usage }
  return undefined
}

/** CSS custom properties: after the last one in the first block that declares any, with the note on the same line. */
function addCss(content: string, name: string, value: string, usage: string): { content: string } | { error: string } {
  if (new RegExp(`--${name}\\s*:`).test(content)) return { error: `--${name} is already in the system.` }
  const block = /\{[^{}]*--[\w-]+\s*:[^{}]*\}/.exec(content)
  if (!block) return { error: 'No custom properties found to add next to.' }
  // Without its closing brace, which may be on the last declaration's line
  const body = block[0].slice(0, -1)
  const last = [...body.matchAll(/^([ \t]*)--[\w-]+\s*:[^;]*;[^\n]*$/gm)].pop()
  const indent = last?.[1] ?? '  '
  const line = `${indent}--${name}: ${value}; /* ${usage.replaceAll('*/', '* /')} */`
  const at = last ? block.index + last.index + last[0].length : block.index + body.trimEnd().length
  // The last declaration of a block may leave out its semicolon: `:root { --a: 1px }`
  const open = /[;{/]$/.test(content.slice(0, at)) ? '' : ';'
  const close = content[at] === '\n' || content.slice(at).trimStart()[0] !== '}' ? '' : '\n'
  return { content: content.slice(0, at) + open + '\n' + line + close + content.slice(at).replace(close ? /^[ \t]+/ : /^$/, '') }
}

/**
 * A raw colour inside a composite value (`0 0 0 3px #c7d2fe` for a focus ring) is a colour the system never sees: the
 * check can't find it and a rebrand doesn't change it. In a real Codex run an agent added such a token. Each opaque
 * colour in it should be a token of its own, referred to with var(): the one the system has, or a new one added first.
 * A see-through colour (a shadow's rgba(0 0 0 / 0.1)) is only replaced when the system has it. A value that is just a
 * colour is a new colour token, and is fine.
 */
export function rawColours(name: string, value: string, tokens: TokenSet): string | undefined {
  const found = [...value.matchAll(/#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)/gi)].map((m) => m[0])
  if (!found.length || found.some((c) => c.trim() === value.trim())) return undefined
  let fixed = value
  const missing: string[] = []
  for (const colour of found) {
    const token = suggestToken(colour, 'color', tokens) ?? nearestTokens(colour, 'color', tokens)[0]
    if (token) fixed = fixed.replace(colour, refOf(token))
    else if (!seeThrough(colour)) missing.push(colour)
  }
  if (fixed === value && !missing.length) return undefined
  const lines = [
    `${name} has a raw colour in its value (${found.join(', ')}). Refer to colour tokens with var() instead, so a change to the colour reaches it.`,
  ]
  if (missing.length)
    lines.push(
      `The system has no token for ${missing.join(', ')}: add each first, with its own usage note (tokenrails add <name> ${missing[0]} "<usage>"), then use var(--<name>) in ${name}.`,
    )
  else lines.push(`Run: tokenrails add ${name} "${fixed}" "<usage>"`)
  return lines.join('\n')
}

const seeThrough = (colour: string) => /^#([0-9a-f]{4}|[0-9a-f]{8})$/i.test(colour) || /^(rgb|hsl)a\(/i.test(colour) || /\/\s*[\d.]+%?\s*\)$/.test(colour)
