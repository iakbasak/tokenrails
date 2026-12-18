import { basename, dirname, relative, resolve, sep } from 'node:path'
import { aboutComponent, howToUse, isOwnFile, type Component } from '../core/components.js'
import type { Finding, Rule } from '../core/types.js'

/** Names agents give a copy of a component the system already has. */
const ALIASES: Record<string, string[]> = {
  Button: ['btn', 'cta', 'action'],
  Modal: ['dialog', 'popup', 'overlay', 'lightbox'],
  Drawer: ['sheet', 'panel', 'flyout'],
  Select: ['dropdown', 'picker'],
  Badge: ['pill', 'chip', 'label', 'status'],
  Tag: ['chip', 'pill', 'token'],
  Card: ['tile', 'box', 'panel'],
  Spinner: ['loader', 'loading'],
  Toast: ['snackbar', 'notification', 'notice'],
  Alert: ['banner', 'callout', 'message'],
  Table: ['datagrid', 'grid'],
  Thumbnail: ['image', 'img', 'picture', 'preview'],
  Avatar: ['userimage', 'profilepic'],
  TopNav: ['navbar', 'header', 'appbar', 'topbar'],
  SideMenu: ['sidebar', 'sidenav', 'navigation'],
  Tooltip: ['hint', 'popover'],
  Input: ['textfield', 'textbox'],
  Switch: ['toggle'],
  Tabs: ['segmented', 'tabbar'],
  ProgressBar: ['progress'],
  EmptyState: ['empty', 'placeholder', 'blankslate'],
}

/** The folders a system keeps its components in: `src/components` for `src/components/Button/Button.tsx`. */
function roots(components: Component[]): string[] {
  const out = new Set<string>()
  for (const c of components)
    for (const f of c.files) {
      const dir = dirname(f)
      out.add(basename(dir) === c.name ? dirname(dir) : dir)
    }
  return [...out]
}

const inside = (dir: string, file: string) => {
  const r = relative(dir, file)
  return r !== '' && !r.startsWith('..') && !r.startsWith(sep)
}

/** The component a new one most likely copies: by name (CustomButton, PrimaryDialog), then by the element it renders. */
export function lookAlike(name: string, source: string, components: Component[]): Component | undefined {
  const lower = name.toLowerCase()
  const byName = components
    .filter((c) => !c.class)
    .sort((a, b) => b.name.length - a.name.length)
    .find((c) => lower.includes(c.name.toLowerCase()) || (ALIASES[c.name] ?? []).some((a) => lower.includes(a)))
  if (byName) return byName
  return components.find((c) => c.replaces.some((tag) => new RegExp(`<${tag}[\\s>/]`).test(source)))
}

/**
 * Every component is in the guidelines. A new component file in the system's component folder that design/components.json
 * doesn't list is either a copy of one the system has (a CustomDialog where Modal exists) or a new component nobody
 * has documented: name the one to use, or ask for its guideline and the reason the existing one doesn't fit.
 */
export const componentRegistry: Rule = {
  id: 'component-registry',
  description: "New components are registered in the guidelines, and don't copy one the system has.",
  files: /\.(tsx|jsx|vue|svelte)$/,
  check(file, source, _tokens, { components = [] }) {
    if (!components.length || /\.(stories|test|spec)\.[jt]sx?$/.test(file)) return []
    const path = resolve(file)
    if (components.some((c) => isOwnFile(c, path))) return []
    // A file in a registered component's own folder is part of it: Button/ButtonGroup.tsx
    const own = components.flatMap((c) => c.files.map(dirname).filter((d) => basename(d) === c.name))
    if (own.some((d) => inside(d, path))) return []
    if (!roots(components).some((r) => inside(r, path))) return []
    const known = new Set(components.map((c) => c.name))
    const findings: Finding[] = []
    const lines = source.split('\n')
    lines.forEach((text, i) => {
      const m = text.match(/^export\s+(?:default\s+)?(?:function\s+|const\s+)([A-Z][A-Za-z0-9]*)/)
      if (!m || known.has(m[1])) return
      const name = m[1]
      const like = lookAlike(name, source, components)
      // Built on the look-alike (an ImageTile that renders <Thumbnail>): reuse done right, it only needs its guideline
      const wraps = like && new RegExp(`<${like.name}[\\s>/]`).test(source)
      findings.push({
        file,
        line: i + 1,
        rule: this.id,
        message:
          like && !wraps
            ? `${name} is not in the component guidelines and looks like ${like.name}. Use ${like.name}, or register ${name} with a usage note that says why ${like.name} doesn't fit`
            : `${name} is not in the component guidelines: register it with a usage note before using it`,
        found: name,
        suggestion: like && !wraps ? howToUse(like) : undefined,
        detail: like && !wraps ? aboutComponent(like) : undefined,
      })
    })
    return findings
  },
}
