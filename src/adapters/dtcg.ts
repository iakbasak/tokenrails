import { readDtcg } from '../core/dtcg.js'
import type { Adapter } from '../core/types.js'

/**
 * W3C Design Tokens (DTCG) JSON: nested groups, `$value` and `$description`. Names become `group-name`. Values are CSS
 * strings (files from before 2025.10) or the stable format's objects; aliases are resolved to what they end up as.
 */
export const dtcg: Adapter = {
  name: 'dtcg',
  accepts: (path, content) => path.endsWith('.json') && /"(\$value|resolutionOrder)"|designtokens\.org\/schemas\//.test(content),
  read(path, content) {
    const json = JSON.parse(content) as Record<string, unknown>
    // A resolver lists token files and how themes combine them; read as tokens it would give names like sets-base-sources-0
    if (Array.isArray(json.resolutionOrder))
      throw new Error(`${path} is a Design Tokens resolver, which tokenrails doesn't read yet. Point "tokens" at one of the token files it lists.`)
    return { source: `${this.name}: ${path}`, tokens: readDtcg(json).map(({ name, value, usage, hex }) => ({ name, value, usage, ...(hex ? { hex } : {}) })) }
  },
}
