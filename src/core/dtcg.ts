import { rgbOf, rgbaOf } from './suggest.js'
import type { Token } from './types.js'

/**
 * The W3C Design Tokens format (https://www.designtokens.org/tr/2025.10/format/), read into CSS values and written back.
 *
 * In the stable 2025.10 format a value is data, not CSS: a colour is `{ colorSpace, components, alpha, hex }`, a size
 * `{ value, unit }`, a shadow an object of those. Files from before it hold CSS strings (`"#0066cc"`, `"16px"`), which
 * most projects still have. Both are read: a string is kept as it is written, an object becomes the CSS it stands for.
 */

type Obj = Record<string, unknown>

export interface DtcgToken extends Token {
  /** Where the token is in the file, as an alias names it: `{color.accent.$root}`. */
  path: string[]
}

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
export const isDtcgToken = (v: unknown): v is Obj => isObj(v) && (v.$value !== undefined || typeof v.$ref === 'string')

/** Does the file write its values as 2025.10 does, as objects? A token added to it has to do the same. */
export const isStableFormat = (content: string) => /"(colorSpace|unit)"\s*:/.test(content)

/** A value that can't be given in CSS: an alias to nothing, a circle, or an object that is no type of the format. */
class NoValue extends Error {}

/** The path a reference names: `{color.blue}`, `#/color/blue` or `{ "$ref": "#/color/blue" }`. Other files are not read. */
function pathOf(ref: unknown): string[] | undefined {
  if (isObj(ref)) return typeof ref.$ref === 'string' && ref.$ref.startsWith('#/') ? pathOf(ref.$ref) : undefined
  if (typeof ref !== 'string') return undefined
  const alias = /^\{([^{}]+)\}$/.exec(ref.trim())
  if (alias) return alias[1].split('.')
  if (!ref.startsWith('#/')) return undefined
  return ref
    .slice(2)
    .split('/')
    .map((p) => p.replaceAll('~1', '/').replaceAll('~0', '~'))
}

const isReference = (v: unknown) => (typeof v === 'string' && /^\s*\{[^{}]+\}\s*$/.test(v)) || (isObj(v) && typeof v.$ref === 'string')

export function readDtcg(root: Obj): DtcgToken[] {
  const expanded = new Map<Obj, Obj>()
  const open = new Set<Obj>()

  /** A group with what it takes over through `$extends`; its own tokens win. */
  function expand(group: Obj): Obj {
    if (group.$extends === undefined) return group
    const done = expanded.get(group)
    if (done) return done
    const name = typeof group.$extends === 'string' ? group.$extends : JSON.stringify(group.$extends)
    if (open.has(group)) throw new Error(`The token file's $extends goes round in a circle at ${name}.`)
    open.add(group)
    const path = pathOf(group.$extends)
    const base = path && find(path, new Set())
    if (!base || !isObj(base.node) || isDtcgToken(base.node)) throw new Error(`The token file's $extends names ${name}, which is not a group in the file.`)
    const out = merge(expand(base.node), group)
    if (out.$type === undefined && base.type) out.$type = base.type
    open.delete(group)
    expanded.set(group, out)
    return out
  }

  function merge(base: Obj, own: Obj): Obj {
    const out: Obj = { ...base, ...own }
    delete out.$extends
    for (const [key, child] of Object.entries(own)) {
      const inherited = base[key]
      if (!key.startsWith('$') && isObj(child) && isObj(inherited) && !isDtcgToken(child) && !isDtcgToken(inherited))
        out[key] = merge(expand(inherited), expand(child))
    }
    return out
  }

  /** What is at a path, and the `$type` that holds there. `seen` are the references being followed, to stop at a circle. */
  function find(path: string[], seen: Set<string>): { node: unknown; type?: string } | undefined {
    let node: unknown = root
    let type = root.$type as string | undefined
    for (const part of path) {
      if (isReference(node)) node = resolve(node, seen)
      if (isObj(node)) node = expand(node)
      if (!node || typeof node !== 'object' || !Object.hasOwn(node, part)) return undefined
      node = (node as Obj)[part]
      if (isObj(node) && typeof node.$type === 'string') type = node.$type
    }
    return { node, type }
  }

  function follow(ref: unknown, seen: Set<string>): { value: unknown; type?: string } {
    const path = pathOf(ref)
    const key = path?.join('/')
    if (!path || !key || seen.has(key)) throw new NoValue()
    const inside = new Set(seen).add(key)
    const target = find(path, inside)
    if (!target) throw new NoValue()
    if (isDtcgToken(target.node)) return valueOf(target.node, target.type, inside)
    // A curly alias names a whole token; only a JSON pointer can name a part of one
    if (typeof ref === 'string') throw new NoValue()
    return { value: resolve(target.node, inside), type: target.type }
  }

  /** A value with every reference in it replaced by what it refers to. */
  function resolve(value: unknown, seen: Set<string>): unknown {
    if (isReference(value)) return follow(value, seen).value
    // `1px solid {color.line}`: not in the specification, but in files written for tools that allowed it
    if (typeof value === 'string')
      return value.replace(/\{[^{}]+\}/g, (alias) => {
        const target = follow(alias, seen)
        return css(target.value, target.type)
      })
    if (Array.isArray(value)) return value.map((v) => resolve(v, seen))
    if (isObj(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, seen)]))
    return value
  }

  /** A token's value without references, and its type: its own, else that of the token it refers to, else its group's. */
  function valueOf(node: Obj, type: string | undefined, seen: Set<string>): { value: unknown; type?: string } {
    const raw = node.$value ?? { $ref: node.$ref }
    if (!isReference(raw)) return { value: resolve(raw, seen), type }
    const target = follow(raw, seen)
    return { value: target.value, type: (node.$type as string | undefined) ?? target.type ?? type }
  }

  const tokens: DtcgToken[] = []
  const walk = (node: Obj, path: string[], type: string | undefined, above: Obj[]) => {
    type = (node.$type as string | undefined) ?? type
    if (isDtcgToken(node)) {
      // $root is the group's own value: `color.accent.$root` is --color-accent
      const name = path.filter((p) => p !== '$root').join('-')
      if (name) tokens.push({ name, ...read(node, type), path })
      return
    }
    const group = expand(node)
    if (above.includes(group)) throw new Error(`The token file's $extends goes round in a circle at {${path.join('.')}}.`)
    for (const [key, child] of Object.entries(group))
      if ((!key.startsWith('$') || key === '$root') && child && typeof child === 'object')
        walk(child as Obj, [...path, key], group.$type as string | undefined, [...above, group])
  }

  function read(node: Obj, type: string | undefined): Token | Omit<Token, 'name'> {
    let usage = node.$description as string | undefined
    try {
      const resolved = valueOf(node, type, new Set())
      const value = css(resolved.value, resolved.type)
      const data = isObj(resolved.value) ? resolved.value : {}
      // The font shorthand has no place for letter spacing: say it, so it isn't lost
      if (data.fontFamily !== undefined && data.letterSpacing !== undefined && usage) {
        const spacing = css(data.letterSpacing)
        if (parseFloat(spacing) !== 0) usage += ` (Set letter-spacing: ${spacing} with it.)`
      }
      const hex = data.colorSpace && !isSeeThrough(data) && typeof data.hex === 'string' ? data.hex.toLowerCase() : undefined
      return { value, usage, ...(hex && hex !== value ? { hex } : {}) }
    } catch (e) {
      if (!(e instanceof NoValue)) throw e
      // Shown as written, so a person sees which token to repair
      const raw = node.$value ?? { $ref: node.$ref }
      return { value: typeof raw === 'string' ? raw : JSON.stringify(raw), usage }
    }
  }

  walk(root, [], undefined, [])
  return tokens
}

/** A token whose value `readDtcg` could not give in CSS, and left as the file writes it: `{color.gone}`. */
export const hasNoValue = (t: Token) => /[{}]/.test(t.value)

/** The weights the format names; CSS knows only `normal` and `bold`. */
const WEIGHTS: Record<string, number> = {
  thin: 100,
  hairline: 100,
  'extra-light': 200,
  'ultra-light': 200,
  light: 300,
  normal: 400,
  regular: 400,
  book: 400,
  medium: 500,
  'semi-bold': 600,
  'demi-bold': 600,
  bold: 700,
  'extra-bold': 800,
  'ultra-bold': 800,
  black: 900,
  heavy: 900,
  'extra-black': 950,
  'ultra-black': 950,
}

/** The CSS a value without references stands for. Values are told apart by their keys, which no two types share. */
function css(value: unknown, type?: string): string {
  if (typeof value === 'string') return type === 'fontWeight' && Object.hasOwn(WEIGHTS, value) ? String(WEIGHTS[value]) : value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    const list = value.flat() as unknown[]
    if (!list.length) throw new NoValue()
    if (list.length === 4 && list.every((v) => typeof v === 'number')) return `cubic-bezier(${list.join(', ')})`
    if (type === 'fontFamily') return list.map((f) => (/^[a-z][\w-]*$/i.test(String(f)) ? f : `"${f}"`)).join(', ')
    // Shadows, and gradient stops: the format gives a gradient no direction, so its stops go in linear-gradient(…, var(--x))
    return list.map((v) => css(v)).join(', ')
  }
  if (!isObj(value)) throw new NoValue()
  const v = value
  const has = (...keys: string[]) => keys.every((k) => v[k] !== undefined)
  // Inside a longer value zero is written without its unit, as people write it: 0 1px 2px
  const part = (key: string, t?: string) => css(v[key], t).replace(/^0[a-z]+$/, '0')
  if (has('colorSpace', 'components')) return colour(v)
  if (has('value', 'unit')) return `${v.value}${v.unit}`
  if (has('offsetX', 'offsetY', 'color')) {
    const spread = has('spread') ? part('spread') : '0'
    const blur = has('blur') ? part('blur') : '0'
    return [v.inset === true && 'inset', part('offsetX'), part('offsetY'), blur, spread !== '0' && spread, part('color')].filter(Boolean).join(' ')
  }
  if (has('color', 'position')) return `${part('color')} ${typeof v.position === 'number' ? `${+(v.position * 100).toFixed(2)}%` : part('position')}`
  if (has('color', 'width', 'style')) return `${part('width')} ${part('style')} ${part('color')}`
  if (has('duration', 'timingFunction')) {
    const delay = has('delay') ? part('delay') : '0'
    return [css(v.duration), part('timingFunction'), delay !== '0' && delay].filter(Boolean).join(' ')
  }
  if (has('fontFamily', 'fontSize')) {
    const size = part('fontSize') + (has('lineHeight') ? `/${part('lineHeight')}` : '')
    return [has('fontWeight') && part('fontWeight', 'fontWeight'), size, part('fontFamily', 'fontFamily')].filter(Boolean).join(' ')
  }
  // A dash pattern has no CSS; the specification's own fallback is a dashed line
  if (has('dashArray')) return 'dashed'
  throw new NoValue()
}

const isSeeThrough = (v: Obj) => typeof v.alpha === 'number' && v.alpha < 1

/** sRGB colours, also written as HSL or HWB, become hex as stylesheets write them; wider spaces keep their CSS function. */
function colour(v: Obj): string {
  // `none` paints as 0 in a colour of its own
  const c = Array.isArray(v.components) ? v.components.map((x) => (x === 'none' ? 0 : x)) : []
  if (c.length !== 3 || !c.every((x) => typeof x === 'number')) throw new NoValue()
  const [a, b, d] = c as number[]
  const space = String(v.colorSpace)
  const alpha = isSeeThrough(v) ? ` / ${v.alpha}` : ''
  const rgb =
    space === 'srgb'
      ? [a, b, d]
      : space === 'hsl'
        ? hslToRgb(a, b / 100, d / 100)
        : space === 'hwb'
          ? hslToRgb(a, 1, 0.5).map((x) => (b + d >= 100 ? b / (b + d) : x * (1 - (b + d) / 100) + b / 100))
          : undefined
  if (rgb) {
    const bytes = rgb.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255))
    return alpha ? `rgb(${bytes.join(' ')}${alpha})` : hexOf(bytes)
  }
  return /^(ok)?(lab|lch)$/.test(space) ? `${space}(${a} ${b} ${d}${alpha})` : `color(${space} ${a} ${b} ${d}${alpha})`
}

const hexOf = (bytes: number[]) => '#' + bytes.map((x) => x.toString(16).padStart(2, '0')).join('')

function hslToRgb(h: number, s: number, l: number): number[] {
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [f(0), f(8), f(4)]
}

const EASINGS: Record<string, number[]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
}

/**
 * A CSS value as the 2025.10 format writes it, with its `$type`, for a token added to such a file. A `var(--accent)`
 * becomes the alias `{color.accent}`, which takes its type from the token it names. Undefined when the format has no
 * way to write the value: it knows only px, rem, ms and s.
 */
export function toDtcg(name: string, value: string, tokens: DtcgToken[], groupType?: string): { type?: string; value: unknown } | undefined {
  const v = value.trim()
  const alias = aliasOf(v, tokens)
  if (alias) return { value: alias }
  if (/^(\{|var\()[^\s]*$/.test(v)) return undefined
  const plain = colourData(v)
  if (plain) return { type: 'color', value: plain }
  const amount = amountData(v)
  if (amount) return { type: amount.unit.endsWith('s') ? 'duration' : 'dimension', value: amount }
  const weight = groupType === 'fontWeight' || /weight/i.test(name)
  if (/^-?\d*\.?\d+$/.test(v)) return { type: weight ? 'fontWeight' : 'number', value: parseFloat(v) }
  if (weight) return Object.hasOwn(WEIGHTS, v) ? { type: 'fontWeight', value: v } : undefined
  const bezier = /^cubic-bezier\(([^)]*)\)$/i.exec(v)?.[1].split(',').map(Number) ?? (Object.hasOwn(EASINGS, v) ? EASINGS[v] : undefined)
  if (bezier) return bezier.length === 4 && !bezier.some(Number.isNaN) ? { type: 'cubicBezier', value: bezier } : undefined
  const layers = v.split(/,(?![^(]*\))/).map((layer) => shadowData(layer.trim(), tokens))
  if (layers.every(Boolean)) return { type: 'shadow', value: layers.length === 1 ? layers[0] : layers }
  if (groupType === 'fontFamily' || (/font|family|typeface/i.test(name) && !/size|leading|line|tracking|spacing/i.test(name))) {
    const fonts = v.split(',').map((f) => f.trim().replace(/^(['"])(.*)\1$/, '$2'))
    if (fonts.every((f) => /^[a-z][\w .-]*$/i.test(f))) return { type: 'fontFamily', value: fonts.length === 1 ? fonts[0] : fonts }
  }
  return undefined
}

function aliasOf(v: string, tokens: DtcgToken[]): string | undefined {
  const name = /^var\(\s*--([\w-]+)\s*\)$/.exec(v)?.[1]
  const token = tokens.find((t) => t.name === name || `{${t.path.join('.')}}` === v)
  return token && `{${token.path.join('.')}}`
}

function amountData(v: string): { value: number; unit: string } | undefined {
  const m = /^(-?\d*\.?\d+)(px|rem|ms|s)$/i.exec(v)
  return m ? { value: parseFloat(m[1]), unit: m[2].toLowerCase() } : undefined
}

function colourData(v: string): Obj | undefined {
  const rgb = rgbOf(v)
  const hex = rgb && { hex: hexOf(rgb) }
  const fn = /^(oklch|hsl)a?\(\s*([\d.]+)(%?)(?:deg)?[\s,]+([\d.]+)(%?)[\s,]+([\d.]+)(?:deg|%)?\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)$/i.exec(v)
  if (fn) {
    const ok = fn[1].toLowerCase() === 'oklch'
    const components = [+fn[2] / (ok && fn[3] ? 100 : 1), ok && fn[5] ? (+fn[4] / 100) * 0.4 : +fn[4], +fn[6]].map((n) => +n.toFixed(5))
    const alpha = fn[7] === undefined ? 1 : +fn[7] / (fn[8] ? 100 : 1)
    return { colorSpace: ok ? 'oklch' : 'hsl', components, ...(alpha < 1 ? { alpha } : {}), ...hex }
  }
  const srgb = rgb ? [...rgb, 1] : rgbaOf(v)
  if (!srgb) return undefined
  const components = srgb.slice(0, 3).map((x) => +(x / 255).toFixed(3))
  return { colorSpace: 'srgb', components, ...(srgb[3] < 1 ? { alpha: srgb[3] } : {}), hex: hexOf(srgb.slice(0, 3)) }
}

/** `[inset] x y [blur [spread]] colour`, as one shadow of the format. */
function shadowData(layer: string, tokens: DtcgToken[]): Obj | undefined {
  const parts: string[] = layer.match(/[\w-]+\([^)]*\)|\S+/g) ?? []
  const inset = parts.includes('inset')
  const lengths: unknown[] = []
  const colours: unknown[] = []
  for (const p of parts.filter((x) => x !== 'inset')) {
    const length = p === '0' ? { value: 0, unit: 'px' } : amountData(p)
    if (length && !length.unit.endsWith('s')) lengths.push(length)
    else {
      const c = aliasOf(p, tokens) ?? colourData(p)
      if (!c) return undefined
      colours.push(c)
    }
  }
  if (lengths.length < 2 || lengths.length > 4 || colours.length !== 1) return undefined
  const none = { value: 0, unit: 'px' }
  const [offsetX, offsetY, blur = none, spread = none] = lengths
  return { color: colours[0], offsetX, offsetY, blur, spread, ...(inset ? { inset } : {}) }
}
