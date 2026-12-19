import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * One component's guideline, from `design/components.json`. A component is either a framework component (`<Button>`,
 * the key is its tag) or a CSS class (`class: "card"`).
 */
export interface Component {
  name: string
  /** Where the component is used. Agents read this to choose it, as they read a token's usage note. */
  usage?: string
  /** The class that is the component, for CSS components: `card`. */
  class?: string
  /** Where a framework component is imported from: `@/components/Button`. */
  import?: string
  /** The component's own files, absolute. They define it, so its rules don't apply to them. */
  files: string[]
  /** HTML elements the component replaces: a `<button>` written by hand where `<Button>` exists. */
  replaces: string[]
  /**
   * HTML elements that are this component's own parts inside it: a segmented control's or a menu's `<button>`s. Inside
   * it they are not hand-written copies of the component that `replaces` them.
   */
  parts: string[]
  /** The values each prop may take: `{ "variant": ["primary", "secondary"] }`. */
  props: Record<string, string[]>
  /** The modifiers a CSS component has: `featured` for `card--featured`. Unset means any. */
  modifiers?: string[]
  /** CSS properties the component owns, which a page must not override: `padding`, `background`. */
  locked: string[]
  /** The props its source declares beyond its variants: `open?: boolean`, `onClose?: () => void`. */
  api?: string[]
  /** One line that uses it as the system intends: `<Button variant="primary">Save</Button>`. Agents copy it. */
  example?: string
}

type Guideline = Partial<Omit<Component, 'name'>>

export const COMPONENTS_FILE = 'design/components.json'

export function readComponents(json: string, cwd: string): Component[] {
  const data = JSON.parse(json) as Record<string, Guideline>
  return Object.entries(data)
    .filter(([name]) => !name.startsWith('$'))
    .map(([name, g]) => ({
      name,
      usage: g.usage,
      class: g.class,
      import: g.import,
      files: (g.files ?? []).map((f) => resolve(cwd, f)),
      replaces: (g.replaces ?? []).map((t) => t.toLowerCase()),
      parts: (g.parts ?? []).map((t) => t.toLowerCase()),
      props: g.props ?? {},
      modifiers: g.modifiers,
      locked: g.locked ?? [],
      example: g.example,
    }))
}

/** The component guidelines named in the config. No file at the default path means the project has none yet. */
export function loadComponents(cwd: string, path: string | undefined): Component[] {
  const file = resolve(cwd, path ?? COMPONENTS_FILE)
  if (!existsSync(file)) {
    if (path) throw new Error(`Component guidelines not found: ${path}`)
    return []
  }
  return readComponents(readFileSync(file, 'utf8'), cwd).map((c) => {
    const source = c.files.find((f) => /\.(tsx|jsx)$/.test(f) && existsSync(f))
    const api = source ? declaredProps(readFileSync(source, 'utf8'), Object.keys(c.props)) : []
    return api.length ? { ...c, api } : c
  })
}

/**
 * The props a component declares in its source, beyond the variants its guideline lists: `open: boolean`,
 * `onClose: () => void`. Read from `interface …Props { … }`, so the agent need not open the file.
 */
export function declaredProps(source: string, skip: string[]): string[] {
  const body = source.match(/interface\s+\w*Props\b[^{]*\{([\s\S]*?)\n\}/)?.[1]
  if (!body) return []
  const out: string[] = []
  for (const m of body.matchAll(/^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)(\?)?\s*:\s*(.+?)\s*;?\s*$/gm)) {
    const [, name, optional, type] = m
    if (name === 'children' || name === 'className' || skip.includes(name)) continue
    out.push(`${name}${optional ?? ''}: ${type}`)
  }
  return out
}

/** A component's usage note, variants and props in one line, for a finding: the agent uses it without opening its source. */
export function aboutComponent(c: Component): string | undefined {
  const variants = Object.entries(c.props).map(([p, v]) => `${p}=${v.join('|')}`)
  const parts = [c.usage?.replace(/\.$/, ''), variants.length ? variants.join('; ') : undefined, c.api?.length ? `props ${c.api.join('; ')}` : undefined]
  const text = parts.filter(Boolean).join('. ')
  const about = text ? `${c.name}: ${text}.` : undefined
  return c.example ? [about, `e.g. ${c.example}`].filter(Boolean).join('\n    ') : about
}

/** Is this file one of the component's own, where it is defined? */
export const isOwnFile = (component: Component, file: string) => component.files.includes(resolve(file))

/** How to use the component instead: `<Button> from @/components/Button`, or `the class card`. */
export const howToUse = (c: Component) => (c.class ? `the class ${c.class}` : `<${c.name}>${c.import ? ` from ${c.import}` : ''}`)

/** Shorthands and the longhands they set: `padding` sets `padding-top`, but `border` does not set `border-radius`. */
const SHORTHANDS: Record<string, RegExp> = {
  background: /^background-/,
  padding: /^padding-/,
  margin: /^margin-/,
  border: /^border-(width|color|style|top|right|bottom|left)/,
  font: /^(font-(size|weight|family|style)|line-height)$/,
  gap: /^(row|column)-gap$/,
  inset: /^(top|right|bottom|left)$/,
}

/** The locked property this property sets, if any: `padding-top` sets a locked `padding`, `background` a locked `background-color`. */
export function lockedBy(property: string, locked: string[]): string | undefined {
  return locked.find((l) => property === l || property.startsWith(`${l}-`) || SHORTHANDS[property]?.test(l))
}

const TEXT_ALIGN = /^(left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/
const TEXT_SIZE = /^(xs|sm|base|md|lg|\d?xl|\[[\d.]+(px|rem|em|pt)\])$/
const BG_LAYOUT = /^(cover|contain|auto|center|top|bottom|left|right|fixed|local|scroll|no-repeat|repeat.*|clip-.*|origin-.*|blend-.*|none)$/
const BORDER_STYLE = /^(solid|dashed|dotted|double|hidden|none|collapse|separate|spacing.*)$/

/** Tailwind utilities and the CSS property each sets, so a class on a component can be checked against its locked properties. */
const UTILITIES: [RegExp, (value: string) => string | undefined][] = [
  [/^p[xytrblse]?$/, () => 'padding'],
  [/^-?m[xytrblse]?$/, () => 'margin'],
  [/^(gap|gap-x|gap-y|space-x|space-y)$/, () => 'gap'],
  [/^(w|min-w|max-w)$/, () => 'width'],
  [/^(h|min-h|max-h)$/, () => 'height'],
  [/^bg$/, (v) => (BG_LAYOUT.test(v) ? undefined : 'background')],
  [/^text$/, (v) => (TEXT_ALIGN.test(v) ? undefined : TEXT_SIZE.test(v) ? 'font-size' : 'color')],
  [/^font$/, (v) => (/^(sans|serif|mono)$/.test(v) ? 'font-family' : 'font-weight')],
  [/^rounded(-[a-z]{1,2})?$/, () => 'border-radius'],
  [/^border(-[xytrblse])?$/, (v) => (BORDER_STYLE.test(v) ? undefined : /^(\d*|\[[\d.]+px\])$/.test(v) ? 'border-width' : 'border-color')],
  [/^shadow$/, () => 'box-shadow'],
  [/^leading$/, () => 'line-height'],
  [/^tracking$/, () => 'letter-spacing'],
  [/^opacity$/, () => 'opacity'],
]

/** The CSS property a Tailwind class sets: `hover:pt-4` sets `padding`, `text-lg` sets `font-size`, `card` none we know of. */
export function propertyOfClass(cls: string): string | undefined {
  const base = cls.replace(/^(?:[\w-]+:|\[[^\]]*\]:)*!?/, '').replace(/!$/, '')
  const parts = base.split('-')
  // -mt-2 is a negative margin
  if (parts[0] === '') parts.splice(0, 2, `-${parts[1]}`)
  for (let i = 1; i <= parts.length; i++) {
    const hit = UTILITIES.find(([re]) => re.test(parts.slice(0, i).join('-')))
    if (hit) return hit[1](parts.slice(i).join('-'))
  }
  return undefined
}
