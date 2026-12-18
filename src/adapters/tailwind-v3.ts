import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { runInThisContext } from 'node:vm'
import type { Adapter, Token } from '../core/types.js'

type Theme = Record<string, unknown>

/** Theme keys Tokenrails reads, and the token family each becomes, so suggestions come from the right one. */
const SECTIONS: Record<string, string> = {
  colors: 'color',
  backgroundColor: 'color',
  textColor: 'color',
  borderColor: 'color',
  spacing: 'spacing',
  borderRadius: 'radius',
  fontSize: 'text',
  fontWeight: 'font-weight',
  fontFamily: 'font',
  lineHeight: 'leading',
  letterSpacing: 'tracking',
  boxShadow: 'shadow',
  zIndex: 'z',
  opacity: 'opacity',
  transitionDuration: 'duration',
}

/** `colors.primary.500` for theme(); keys with a dot need brackets: `spacing[0.5]`. */
const themePath = (path: string[]) => path.map((k, i) => (k.includes('.') ? `[${k}]` : i ? `.${k}` : k)).join('')

/** A theme value as CSS: fontSize may be `['1.125rem', { lineHeight: … }]`, fontFamily a list of families. */
function cssValue(section: string, value: unknown): string | undefined {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (!Array.isArray(value)) return undefined
  if (section === 'fontFamily') return value.map((f) => (/\s/.test(f) && !/^['"]/.test(f) ? `"${f}"` : f)).join(', ')
  return typeof value[0] === 'string' ? value[0] : undefined
}

/**
 * Usage notes from the config's own comments: `// Primary actions` above `primary: '#3b3fd8',`
 * (or after it, on the same line). Keys are tracked by brace nesting, so `500` under `primary` and `500` under `gray` stay apart.
 */
function comments(source: string): Map<string, string> {
  const notes = new Map<string, string>()
  const stack: string[] = []
  let above: string | undefined
  for (const raw of source.split('\n')) {
    const line = raw.trim()
    const note = line.match(/^(?:\/\/|\/\*+|\*)\s*(.*?)\s*(?:\*\/)?$/)
    if (note) {
      if (note[1] && note[1] !== '/') above = note[1]
      continue
    }
    const key = line.match(/^['"]?([\w.-]+)['"]?\s*:\s*(.*)$/)
    const rest = key?.[2] ?? line
    const trailing = rest.match(/,?\s*\/\/\s*(.+)$/)?.[1]
    if (key) {
      const text = trailing ?? above
      if (text) notes.set([...stack, key[1]].filter((k) => k && k !== 'theme' && k !== 'extend').join('.'), text)
    }
    // Nesting: every brace or bracket opened on the line is one level, named by its key when the line has one
    const opens = (rest.match(/[{[]/g) ?? []).length
    const closes = (line.match(/[}\]]/g) ?? []).length
    for (let i = 0; i < opens; i++) stack.push(i === 0 && key ? key[1] : '')
    for (let i = 0; i < closes; i++) stack.pop()
    above = undefined
  }
  return notes
}

/**
 * Load the config the way Tailwind does: CommonJS or ESM (`export default`), from the project's own node_modules.
 * Like Tailwind, a CommonJS `module.exports` config also loads in a `"type": "module"` package.
 */
function load(path: string, source: string): { theme?: Theme & { extend?: Theme } } {
  const full = resolve(path)
  const require = createRequire(full)
  const unwrap = (mod: unknown) => (mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod) as { theme?: Theme }
  try {
    try {
      return unwrap(require(full))
    } catch (e) {
      if (!(e instanceof ReferenceError && /\b(module|exports|require)\b/.test(e.message))) throw e
      const module = { exports: {} as unknown }
      const wrapped = runInThisContext(`(function (module, exports, require, __filename, __dirname) {${source}\n})`, { filename: full })
      wrapped(module, module.exports, require, full, dirname(full))
      return unwrap(module.exports)
    }
  } catch (e) {
    const why = e instanceof Error ? e.message.split('\n')[0] : String(e)
    const hint = /\.[cm]?ts$/.test(full) ? ' A TypeScript config needs Node 22.18 or later.' : ''
    throw new Error(`Could not load ${path}: ${why}. Run npm install in the project first.${hint}`)
  }
}

/**
 * Tailwind CSS v3 config (`tailwind.config.js`, `.cjs`, `.mjs`, `.ts`): the values in `theme` and `theme.extend`.
 * Tailwind's default palette and scale are not tokens unless the config lists them: a team's system is what it wrote down.
 * Each token knows its class (`bg-primary`, `p-4`, `rounded-lg`) and its CSS form, `theme('colors.primary')`,
 * since v3 tokens are not CSS variables.
 */
export const tailwindV3: Adapter = {
  name: 'tailwind-v3',
  accepts: (path) => /(^|[\\/])tailwind\.config\.[cm]?[jt]s$/.test(path),
  read(path, content) {
    const config = load(path, content)
    const base = { ...config.theme }
    const extend = (base.extend ?? {}) as Theme
    delete base.extend
    const get = (p: string) =>
      p
        .split(/\.|\[|\]/)
        .filter(Boolean)
        .reduce<unknown>((o, k) => (o as Theme | undefined)?.[k], merged)
    // A section can be a function of the theme: spacing: ({ theme }) => ({ ...theme('spacing'), 18: '4.5rem' })
    const call = (v: unknown) => (typeof v === 'function' ? (v as (h: object) => unknown)({ theme: get, colors: {} }) : v)
    const merged: Theme = {}
    for (const key of new Set([...Object.keys(base), ...Object.keys(extend)])) merged[key] = call(base[key])
    for (const key of Object.keys(extend)) {
      const a = merged[key]
      const b = call(extend[key])
      merged[key] = a && typeof a === 'object' && b && typeof b === 'object' && !Array.isArray(b) ? { ...a, ...b } : (b ?? a)
    }

    const notes = comments(content)
    const tokens: Token[] = []
    const walk = (section: string, family: string, node: unknown, keys: string[]) => {
      const value = cssValue(section, node)
      if (value !== undefined) {
        // DEFAULT is the bare class: colors.primary.DEFAULT is bg-primary, borderRadius.DEFAULT is rounded
        const named = keys.filter((k, i) => k !== 'DEFAULT' || i < keys.length - 1)
        const shown = named.length ? named : keys
        const path = [section, ...keys]
        tokens.push({
          name: `${family}-${shown.join('-')}`,
          value,
          // A note above `primary: {` covers primary.DEFAULT
          usage: notes.get(path.join('.')) ?? (keys.at(-1) === 'DEFAULT' ? notes.get(path.slice(0, -1).join('.')) : undefined),
          utility: named.join('-'),
          ref: `theme('${themePath(path)}')`,
        })
        return
      }
      if (node && typeof node === 'object' && !Array.isArray(node)) for (const [k, v] of Object.entries(node)) walk(section, family, v, [...keys, k])
    }
    for (const [section, family] of Object.entries(SECTIONS)) if (merged[section]) walk(section, family, merged[section], [])
    // theme.spacing (not theme.extend.spacing) replaces Tailwind's scale: only its keys are classes
    const own = call(base.spacing)
    const spacingScale = own && typeof own === 'object' ? Object.keys(merged.spacing as Theme) : undefined
    return { source: `${this.name}: ${path}`, tokens, ...(spacingScale ? { spacingScale } : {}) }
  },
}
