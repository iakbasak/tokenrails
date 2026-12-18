import { blocks, designLines, isDefinition } from './css.js'
import { normalize } from './suggest.js'

/**
 * A first token file for a project that has none, drafted from the values its stylesheets already use. Each value used
 * at least `min` times becomes a token named after its family and value (`space-16`, `color-3b3fd8`), with a draft
 * usage note that says where it is used today, for a person (or an agent) to rewrite as when to use it. Custom
 * properties the stylesheets already define keep their names, so `var(--brand)` goes on working.
 */

/** The token families, by property, in the order a token file lists them. Names match the prefixes `check` suggests from. */
const FAMILIES: { group: string; property: RegExp; values: RegExp; what: string }[] = [
  {
    group: 'color',
    property:
      /^(color|background|background-color|border|border-[a-z-]*color|border-(top|right|bottom|left)|outline|outline-color|fill|stroke|caret-color|accent-color|text-decoration-color)$/,
    values: /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)/gi,
    what: 'colour',
  },
  {
    group: 'space',
    property: /^(padding|margin|gap|row-gap|column-gap|inset)(-[a-z-]+)?$|^(top|right|bottom|left)$/,
    values: /(?<![\w.-])\d*\.?\d+(px|rem)\b/g,
    what: 'space',
  },
  { group: 'radius', property: /radius$/, values: /(?<![\w.-])\d*\.?\d+(px|rem)\b/g, what: 'radius' },
  { group: 'text', property: /^font-size$/, values: /(?<![\w.-])\d*\.?\d+(px|rem)\b/g, what: 'font size' },
  { group: 'leading', property: /^line-height$/, values: /^\s*\d*\.?\d+(px|rem)?\s*$/g, what: 'line height' },
  { group: 'weight', property: /^font-weight$/, values: /^\s*\d00\s*$/g, what: 'font weight' },
  { group: 'shadow', property: /^(box-shadow|text-shadow)$/, values: /^.*\d.*$/g, what: 'shadow' },
  { group: 'duration', property: /^(transition|transition-duration|animation|animation-duration)$/, values: /(?<![\w.-])\d*\.?\d+(ms|s)\b/g, what: 'duration' },
  { group: 'z', property: /^z-index$/, values: /^\s*\d+\s*$/g, what: 'z-index' },
  { group: 'opacity', property: /^opacity$/, values: /^\s*0?\.\d+\s*$/g, what: 'opacity' },
]

interface DraftToken {
  $value: string
  $description: string
}

export interface DraftUse {
  /** The value as most often written. */
  value: string
  count: number
  /** Where it is used: `.btn background`. */
  where: string[]
}

/** What a custom property's name says it holds: `--radius-card` a radius, `--gap` a space. */
const HINTS: Record<string, RegExp> = {
  space: /space|spacing|gap|gutter|pad|margin|inset/,
  radius: /radius|rounded|corner/,
  text: /font-size|text|fs-|size-(xs|sm|md|lg|xl)/,
  leading: /line-height|leading/,
  weight: /weight/,
  shadow: /shadow|elevation/,
  duration: /duration|speed|transition|motion/,
  z: /(^--z|z-index|layer)/,
  opacity: /opacity|alpha/,
}

export interface Draft {
  /**
   * The token file, in DTCG JSON with flat names: `{ "space-16": { "$value": "16px", "$description": "Draft: …" } }`.
   * Flat, so a custom property the project already has, such as `--radius`, keeps its name next to `radius-12`.
   */
  tokens: Record<string, DraftToken>
  /** How many tokens each family got. */
  counts: Record<string, number>
  /** Values used fewer than `min` times, left out: likely one-offs to replace with a token. */
  oneOffs: number
  /** Custom properties the stylesheets define, kept by name. */
  kept: string[]
}

const label = (group: string, value: string) => {
  const n = normalize(value)
  if (group === 'color') return n.replace(/^#/, '')
  if (group === 'opacity') return String(Math.round(parseFloat(n) * 100))
  return n.replace(/(px|ms)$/, '').replace('.', '_')
}

export function draft(files: { path: string; css: string }[], min = 2): Draft {
  const uses = new Map<string, Map<string, DraftUse & { spellings: Map<string, number> }>>()
  const defined = new Map<string, { value: string; where: string[] }>()
  for (const { path, css } of files) {
    // Which rule each line belongs to, so a note can say `.btn background`
    const selectorAt = new Map<number, string>()
    for (const b of blocks(css)) for (const p of b.properties) selectorAt.set(p.line, b.selector.split(',')[0].trim())
    for (const { line, text } of designLines(css)) {
      if (isDefinition(text)) {
        for (const m of text.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+)/g)) if (!defined.has(m[1])) defined.set(m[1], { value: m[2].trim(), where: [path] })
        continue
      }
      for (const d of text.matchAll(/(?:^|[;{\s])([a-z-]+)\s*:\s*([^;{}]+)/g)) {
        const property = d[1].toLowerCase()
        const value = d[2].replace(/var\([^)]*\)/g, ' ').replace(/\s*!important\s*$/, '')
        const family = FAMILIES.find((f) => f.property.test(property))
        if (!family) continue
        const found =
          family.group === 'shadow'
            ? /\d/.test(value) && !/^\s*none\s*$/.test(value)
              ? [value.trim()]
              : []
            : [...value.matchAll(family.values)].map((m) => m[0].trim())
        for (const v of found) {
          if (/^0(px|rem|ms|s)?$/.test(v)) continue
          const key = family.group === 'shadow' ? v.replace(/\s+/g, ' ') : normalize(v)
          const group = uses.get(family.group) ?? new Map()
          uses.set(family.group, group)
          const use = group.get(key) ?? { value: v, count: 0, where: [], spellings: new Map<string, number>() }
          use.count++
          use.spellings.set(v, (use.spellings.get(v) ?? 0) + 1)
          const where = `${selectorAt.get(line) ?? path} ${property}`
          if (!use.where.includes(where)) use.where.push(where)
          group.set(key, use)
        }
      }
    }
  }

  const tokens: Draft['tokens'] = {}
  const counts: Record<string, number> = {}
  let oneOffs = 0
  // A value a defined custom property already holds belongs to it, not to a new token: by its value for colours, and
  // for sizes only when its name says its family (--radius: 8px holds radii, not every 8px of padding)
  const held = (group: string, key: string) =>
    [...defined].some(([name, d]) => normalize(d.value) === key && (group === 'color' ? key.startsWith('#') : HINTS[group]?.test(name)))
  for (const family of FAMILIES) {
    const group = uses.get(family.group)
    if (!group) continue
    const entries = [...group.entries()].filter(([key]) => !held(family.group, key))
    for (const [, use] of entries) if (use.count < min) oneOffs++
    const kept = entries
      .filter(([, use]) => use.count >= min)
      .sort(([a, x], [b, y]) =>
        family.group === 'color' || family.group === 'shadow' ? y.count - x.count : (parseFloat(normalize(a)) || 0) - (parseFloat(normalize(b)) || 0),
      )
    if (!kept.length) continue
    kept.forEach(([, use], i) => {
      const value = [...use.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0]
      const name = family.group === 'shadow' ? String(i + 1) : label(family.group, value)
      const sample = use.where.slice(0, 3).join(', ') + (use.where.length > 3 ? `, and ${use.where.length - 3} more` : '')
      tokens[`${family.group}-${name}`] = {
        $value: value,
        $description: `Draft: ${family.what} used ${use.count} times (${sample}). Rewrite as when to use it, and rename the token for its role.`,
      }
    })
    counts[family.group] = kept.length
  }
  // Defined custom properties keep their own names: `--brand` is token `brand`, so var(--brand) still resolves
  for (const [name, d] of defined) {
    tokens[name.slice(2)] = { $value: d.value, $description: `Draft: defined in ${d.where[0]}. Rewrite as when to use it.` }
  }
  return { tokens, counts, oneOffs, kept: [...defined.keys()] }
}
