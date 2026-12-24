import { NAMED_COLOURS } from './named-colours.js'
import type { Token, TokenSet } from './types.js'

/** How a stylesheet or inline style refers to a token: `var(--space-4)`, or `theme('spacing.4')` for a Tailwind v3 config. */
export const refOf = (token: Token) => token.ref ?? `var(--${token.name})`

/**
 * Token name prefixes that fit a CSS property, most specific first, then words a token name may carry instead, for
 * systems that name tokens their own way: Primer's `borderRadius-medium`, `zIndex-modal`, `text-body-lineHeight-small`.
 */
const families: [RegExp, string[], RegExp?][] = [
  [/font-size/, ['text-', 'font-size-'], /(text|font).*size|fontsize/],
  [/line-height/, ['leading-'], /lineheight|leading/],
  [/letter-spacing/, ['tracking-'], /letterspacing|tracking/],
  [/font-weight/, ['weight-', 'font-weight-'], /weight/],
  [/z-index/, ['z-'], /zindex|z-index/],
  [/opacity/, ['opacity-'], /opacity/],
  [/radius/, ['radius-'], /radius/],
  [/shadow/, ['shadow-'], /shadow/],
  [/transition|animation|duration|delay/, ['duration-', 'delay-'], /duration|delay/],
  [/(padding|margin|gap|inset|top|right|bottom|left|width|height)/, ['space-', 'spacing-', 'size-'], /space|spacing|gap|padding|margin|(^|-)size-\d/],
  [/(color|background|border|fill|stroke|outline)/, ['color-', '']],
]

/** The family entry for a property; tokens fit it by prefix, or by a word in their name when none has the prefix. */
const familyFor = (property: string) => families.find(([re]) => re.test(property))
const byWord = (word: RegExp | undefined, list: Token[]) => (word ? list.filter((t) => word.test(t.name.toLowerCase())) : [])

const NAMED: Record<string, string> = NAMED_COLOURS
const WEIGHTS: Record<string, string> = { normal: '400', bold: '700' }

/** The RGB of a hex colour, when it is one: `#fff` and `#FFFFFF` are both [255, 255, 255]. Alpha below 1 is not a plain colour. */
export function rgbOf(value: string): [number, number, number] | undefined {
  let v = value.trim().toLowerCase()
  v = NAMED[v] ?? v
  const ok = v.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?)\s*)?\)$/)
  if (ok) {
    if (ok[4] !== undefined && parseFloat(ok[4]) !== (ok[4].endsWith('%') ? 100 : 1)) return undefined
    const L = ok[1].endsWith('%') ? parseFloat(ok[1]) / 100 : parseFloat(ok[1])
    const C = ok[2].endsWith('%') ? (parseFloat(ok[2]) / 100) * 0.4 : parseFloat(ok[2])
    return oklchToRgb(L, C, parseFloat(ok[3]))
  }
  const fn = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/)
  if (fn) {
    if (fn[4] !== undefined && parseFloat(fn[4]) !== (fn[4].endsWith('%') ? 100 : 1)) return undefined
    return [+fn[1], +fn[2], +fn[3]]
  }
  const hex = v.match(/^#([0-9a-f]{3,8})$/)?.[1]
  if (!hex || hex.length === 5 || hex.length === 7) return undefined
  const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex
  if (full.length === 8 && !full.endsWith('ff')) return undefined
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

/** A see-through colour's red, green, blue (0–255) and alpha: `#0000001a` and `rgba(0, 0, 0, 0.1)` are both [0, 0, 0, 0.1]. */
export function rgbaOf(value: string): [number, number, number, number] | undefined {
  const v = value.trim().toLowerCase()
  const fn = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*[,/]\s*([\d.]+)(%?)\s*\)$/)
  if (fn) return [+fn[1], +fn[2], +fn[3], +(parseFloat(fn[4]) / (fn[5] ? 100 : 1)).toFixed(2)]
  const hex = v.match(/^#([0-9a-f]{4}|[0-9a-f]{8})$/)?.[1]
  if (!hex) return undefined
  const full = hex.length === 4 ? [...hex].map((c) => c + c).join('') : hex
  const [r, g, b, a] = [0, 2, 4, 6].map((i) => parseInt(full.slice(i, i + 2), 16))
  return [r, g, b, +(a / 255).toFixed(2)]
}

/** OKLCH (Tailwind v4's and shadcn/ui's colours) to sRGB, 0–255, by the CSS Color 4 formulas. */
function oklchToRgb(L: number, C: number, hue: number): [number, number, number] {
  const a = C * Math.cos((hue * Math.PI) / 180)
  const b = C * Math.sin((hue * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  const gamma = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
  return linear.map((x) => Math.round(Math.min(1, Math.max(0, gamma(x))) * 255)) as [number, number, number]
}

/** A number in a unit that compares: 1rem is 16px, 0.15s is 150ms. */
function amountOf(value: string): { n: number; unit: string } | undefined {
  const m = value
    .trim()
    .toLowerCase()
    .match(/^(-?\d*\.?\d+)(px|rem|ms|s|deg)?$/)
  if (!m) return undefined
  const n = parseFloat(m[1])
  if (m[2] === 'rem') return { n: n * 16, unit: 'px' }
  if (m[2] === 's') return { n: n * 1000, unit: 'ms' }
  return { n, unit: m[2] ?? '' }
}

/**
 * One spelling for values that mean the same: `#FFF`, `white` and `rgb(255 255 255)` are `#ffffff`; `1rem` is `16px`;
 * `rgba(0, 0, 0, 0.1)` is `rgb(0 0 0 / 0.1)`, also inside a shadow.
 */
export function normalize(value: string): string {
  const v = value.trim().toLowerCase().replace(/\s+/g, ' ')
  const rgb = rgbOf(v)
  if (rgb) return '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('')
  const amount = amountOf(v)
  if (amount) return `${+amount.n.toFixed(3)}${amount.unit}`
  return (
    WEIGHTS[v] ??
    v.replace(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/g, (c) => {
      const rgba = rgbaOf(c)
      if (rgba && rgba[3] < 1) return `rgb(${rgba.slice(0, 3).join(' ')} / ${rgba[3]})`
      return c === v ? c : normalize(c)
    })
  )
}

const valuesOf = (t: Token) => [t.value, ...(t.values ?? []), ...(t.hex ? [t.hex] : [])]

/** The tokens of the family a property takes, or every token when the property has no family. */
function familyOf(property: string, tokens: TokenSet): Token[] | undefined {
  const family = familyFor(property)
  if (!family) return undefined
  const [, prefixes, word] = family
  // Most specific prefix first, as in the table; '' (colours) matches every token, so it only counts for colour values
  // Colours are every colour-valued token: a system's `color-` tokens may be a side palette (Primer's `color-ansi-*`)
  if (prefixes.includes('')) return tokens.tokens.filter((t) => valuesOf(t).some((v) => rgbOf(v)))
  for (const p of prefixes) {
    const hits = tokens.tokens.filter((t) => t.name.startsWith(p))
    if (hits.length) return hits
  }
  return byWord(word, tokens.tokens)
}

/**
 * A token whose value is what was written, so the fix is a rename, not a decision. Spellings that mean the same match:
 * `#fff` is `#ffffff`, `1rem` is `16px`, `0.15s` is `150ms`, and a token matches in any of its themes.
 * The property decides which family to look in: 16px in `padding` is a space token, in `font-size` a text token.
 * Unitless numbers (weights, z-indexes) are only suggested from their own family, never across families.
 */
export function suggestToken(found: string, property: string, tokens: TokenSet): Token | undefined {
  const want = normalize(found)
  // Tokens with a usage note first: they are the ones the system means people to use (Primer's `zIndex-modal` over `base-zIndex-400`)
  const same = tokens.tokens.filter((t) => valuesOf(t).some((v) => normalize(v) === want)).sort((a, b) => +!a.usage - +!b.usage)
  if (!same.length) return undefined
  const family = familyFor(property)
  if (family?.[1].includes('')) return byRole(property, same)
  // A known property only takes a token from its own family: 16px in font-size is never a space token
  if (family) return family[1].map((p) => same.find((t) => t.name.startsWith(p))).find(Boolean) ?? byWord(family[2], same)[0]
  return /^-?[\d.]+$/.test(found) ? undefined : same[0]
}

/** Words in a colour token's name that say which property it is for: `bgColor-default` is a background. */
const ROLES: [RegExp, RegExp][] = [
  [/background|fill/, /bg|background|surface|fill/],
  [/border|outline|stroke/, /border|outline|stroke/],
  [/color/, /fg|text|ink|foreground/],
]

/** Of the colour tokens with the value, the one named for this property (its `default` if it has one), else a `color-` token, else the first. */
function byRole(property: string, same: Token[]): Token | undefined {
  const role = ROLES.find(([re]) => re.test(property))?.[1]
  const named = (t: Token) => t.name.toLowerCase().replace(/color/g, '')
  const fits = role ? same.filter((t) => role.test(named(t))) : []
  return fits.find((t) => /default/i.test(t.name)) ?? fits[0] ?? same.find((t) => t.name.startsWith('color-')) ?? same[0]
}

/** How far apart two colours look, roughly: 0 is the same colour, 441 black against white. */
const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/**
 * When no token has the value: the token a value was almost certainly meant to be, or the two it falls between.
 * A colour a shade off a token (#7a3e1e for #7a3e1d) is that token. A length or time within 1px or 1ms of a token is that
 * token; one between two tokens of its family is either, and the agent chooses by their usage notes. Outside the scale,
 * or for a colour that is simply different, nothing: guessing there would be inventing.
 */
export function nearestTokens(found: string, property: string, tokens: TokenSet): Token[] {
  const family = familyOf(property, tokens)
  if (!family?.length) return []
  const rgb = rgbOf(found)
  if (rgb) {
    const close = family
      .map((t) => ({
        t,
        d: Math.min(
          ...valuesOf(t)
            .map((v) => rgbOf(v))
            .filter(Boolean)
            .map((c) => distance(rgb, c!)),
        ),
      }))
      .filter((x) => x.d <= 6)
      .sort((a, b) => a.d - b.d)
    return close.length ? [close[0].t] : []
  }
  const amount = amountOf(found)
  if (!amount || !amount.unit) return []
  const scale = family
    .map((t) => ({ t, a: amountOf(t.value) }))
    .filter((x) => x.a && x.a.unit === amount.unit)
    .sort((x, y) => x.a!.n - y.a!.n)
  const below = scale.filter((x) => x.a!.n <= amount.n).pop()
  const above = scale.find((x) => x.a!.n >= amount.n)
  if (!below || !above) return []
  const tolerance = amount.unit === 'px' ? 1 : amount.unit === 'ms' ? 1 : 0
  const near = [below, above].filter((x) => Math.abs(x.a!.n - amount.n) <= tolerance)
  if (near.length) return [near.sort((x, y) => Math.abs(x.a!.n - amount.n) - Math.abs(y.a!.n - amount.n))[0].t]
  // A neighbour more than twice as far off is a different kind of value: 20px is not almost a 999px pill
  const close = (n: number) => Math.max(n, amount.n) <= 2 * Math.min(n, amount.n)
  return [below, above].filter((x) => close(Math.abs(x.a!.n)) && Math.sign(x.a!.n) === Math.sign(amount.n)).map((x) => x.t)
}

/**
 * The fix to show for a raw value: the token with that value, else the nearest one or two, named as such so the agent
 * knows to check their usage notes. `name` turns a token into what to write: `var(--space-4)`, `p-4`.
 */
export function suggestion(found: string, property: string, tokens: TokenSet, name: (t: Token) => string): string | undefined {
  // -4px is a space token turned around: calc(-1 * var(--space-1))
  if (/^-[\d.]/.test(found)) return suggestion(found.slice(1), property, tokens, (t) => `calc(-1 * ${name(t)})`)
  const exact = suggestToken(found, property, tokens)
  if (exact) return name(exact)
  const near = nearestTokens(found, property, tokens)
  if (near.length === 1) return `${name(near[0])} (the nearest token; check its usage note)`
  if (near.length === 2) return `${name(near[0])} or ${name(near[1])} (it falls between them; choose by their usage notes)`
  return undefined
}

/**
 * When there is no suggestion, what the system has instead, so the agent knows whether this is a gap or a choice:
 * no token of the kind at all (no durations), the few it has to choose from (shadows), or none near the value.
 */
export function gapNote(found: string, property: string, tokens: TokenSet, name: (t: Token) => string): string | undefined {
  const family = familyOf(property, tokens)
  if (!family) return undefined
  if (!family.length) return 'The system has no token for this kind of value.'
  if (family.length <= 4 && !amountOf(found)?.unit)
    return `The system has: ${family.map((t) => `${name(t)}${t.usage ? ` (${t.usage.replace(/\.$/, '')})` : ''}`).join(', ')}. Use the one whose note fits.`
  if (/shadow/.test(property))
    return `The system has: ${family
      .slice(0, 4)
      .map((t) => `${name(t)}${t.usage ? ` (${t.usage.replace(/\.$/, '')})` : ''}`)
      .join(', ')}. Use the one whose note fits.`
  return 'No token is near it.'
}

/**
 * Colour tokens that look the same: an agent can't choose between them by eye, and the system probably meant one.
 * Exact repeats in different roles (`surface` and `on-brand` both white) are by design, so only near misses count.
 */
export function lookAlikes(tokens: TokenSet): [Token, Token][] {
  const colours = tokens.tokens.map((t) => ({ t, rgb: rgbOf(t.value) })).filter((x) => x.rgb)
  const out: [Token, Token][] = []
  colours.forEach((a, i) =>
    colours.slice(i + 1).forEach((b) => {
      const d = distance(a.rgb!, b.rgb!)
      if (d > 0 && d <= 6) out.push([a.t, b.t])
    }),
  )
  return out
}
