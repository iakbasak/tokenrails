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
  if (path.endsWith('.json')) {
    const json = JSON.parse(content) as Record<string, unknown>
    const indent = /^\{\n([ \t]+)"/.exec(content)?.[1] ?? '  '
    const error = content.includes('"$value"') ? addDtcg(json, name, value, usage) : addFamily(json, name, value, usage)
    if (error) return { error }
    return { content: JSON.stringify(json, null, indent) + '\n' }
  }
  if (/\.(s?css)$/.test(path)) return addCss(content, name, value, usage)
  return { error: `tokenrails add writes JSON (tokens.json, DTCG) and CSS token files; add ${name} to ${path} by hand.` }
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

/** DTCG: `motion-fast` goes to motion.fast, under the longest group that already exists. */
function addDtcg(json: Record<string, unknown>, name: string, value: string, usage: string): string | undefined {
  const parts = name.split('-')
  let node = json
  let i = 0
  while (i < parts.length - 1 && node[parts[i]] && typeof node[parts[i]] === 'object' && !('$value' in (node[parts[i]] as object)))
    node = node[parts[i++]] as Record<string, unknown>
  const key = parts.slice(i).join('-')
  if (node[key]) return `${name} is already in the system.`
  node[key] = { $value: value, $description: usage }
  return undefined
}

/** CSS custom properties: after the last one in the first block that declares any, with the note on the same line. */
function addCss(content: string, name: string, value: string, usage: string): { content: string } | { error: string } {
  if (new RegExp(`--${name}\\s*:`).test(content)) return { error: `--${name} is already in the system.` }
  const block = /\{[^{}]*--[\w-]+\s*:[^{}]*\}/.exec(content)
  if (!block) return { error: 'No custom properties found to add next to.' }
  const body = block[0]
  const last = [...body.matchAll(/^([ \t]*)--[\w-]+\s*:[^;]*;[^\n]*$/gm)].pop()
  const indent = last?.[1] ?? '  '
  const line = `${indent}--${name}: ${value}; /* ${usage.replaceAll('*/', '* /')} */`
  const at = last ? block.index + last.index + last[0].length : block.index + body.length - 1
  return { content: content.slice(0, at) + '\n' + line + content.slice(at) }
}
