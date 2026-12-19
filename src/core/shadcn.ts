import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

/** What a shadcn/ui project's own `components.json` says: where its theme CSS and its components are. */
export interface Shadcn {
  /** The stylesheet with the theme variables, relative to the project: `src/index.css`, `app/globals.css`. */
  css: string
  /** The folder of the components shadcn added, relative to the project: `src/components/ui`. */
  ui: string
  /** How code imports them: `@/components/ui`. */
  importBase: string
  /** Folders with the app's code, for `include`. */
  include: string[]
}

/** The shadcn/ui setup of a project, if it has one: a `components.json` with a `tailwind.css` and an `aliases.ui`. */
export function detectShadcn(cwd: string): Shadcn | undefined {
  const file = join(cwd, 'components.json')
  if (!existsSync(file)) return undefined
  let data: { tailwind?: { css?: string }; aliases?: { ui?: string; components?: string } }
  try {
    data = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return undefined
  }
  const css = data.tailwind?.css
  const importBase = data.aliases?.ui ?? (data.aliases?.components ? `${data.aliases.components}/ui` : undefined)
  if (!css || !importBase) return undefined
  // `@/` points at src/ in Vite projects and at the root in Next.js ones
  const bare = importBase.replace(/^[@~]\//, '')
  const ui = [posix.join('src', bare), bare].find((d) => existsSync(join(cwd, d))) ?? posix.join('src', bare)
  const include = ['src', 'app', 'components', 'pages'].filter((d) => existsSync(join(cwd, d)))
  return { css, ui, importBase, include: include.length ? include : ['src'] }
}

/** What each shadcn/ui component is for, in a line, and the HTML element a hand-written copy would use. */
const KNOWN: Record<string, { usage: string; replaces?: string[] }> = {
  button: { usage: 'Every action: submit, save, open, confirm. One default (primary) button per view.', replaces: ['button'] },
  input: { usage: 'A single-line text field, with a Label.', replaces: ['input'] },
  textarea: { usage: 'Multi-line text, with a Label.', replaces: ['textarea'] },
  label: { usage: 'The label of a form field.', replaces: ['label'] },
  select: { usage: 'Choosing one of a list of options.', replaces: ['select'] },
  checkbox: { usage: 'An on/off choice in a form or list.' },
  switch: { usage: 'A setting that takes effect at once.' },
  'radio-group': { usage: 'Choosing one of a few options, all visible.' },
  card: { usage: 'A bordered surface that groups related content: CardHeader, CardTitle, CardContent, CardFooter.' },
  badge: { usage: 'A short status or tag.' },
  dialog: { usage: 'A modal for a focused task or details.', replaces: ['dialog'] },
  'alert-dialog': { usage: 'A modal that asks to confirm a destructive or important action.' },
  sheet: { usage: 'A panel that slides in from the edge.' },
  table: { usage: 'Tabular data: TableHeader, TableRow, TableHead, TableCell.', replaces: ['table'] },
  tabs: { usage: 'Switching between views in the same place.' },
  separator: { usage: 'A line between sections.', replaces: ['hr'] },
  progress: { usage: 'Progress of a task, such as an upload.', replaces: ['progress'] },
  skeleton: { usage: 'A placeholder while content loads.' },
  avatar: { usage: "A person's or organization's picture, with a fallback." },
  alert: { usage: 'A message in the page: info, warning, error.' },
  tooltip: { usage: 'A short hint on hover or focus.' },
  'dropdown-menu': { usage: 'A menu of actions opened from a button.' },
  popover: { usage: 'Rich content in a floating panel.' },
  accordion: { usage: 'Sections that expand and collapse.' },
  'scroll-area': { usage: 'A scrollable region with styled scrollbars.' },
  sonner: { usage: 'Toast notifications.' },
  'toggle-group': { usage: 'A set of toggles: one or several on.' },
}

const pascal = (file: string) => file.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase())

/**
 * The values each cva() variant takes, from the source: `variants: { variant: { default: …, outline: … }, size: { … } }`.
 * Read with brace matching, not a parser: enough for the shape shadcn writes.
 */
export function cvaVariants(source: string): Record<string, string[]> {
  const start = source.search(/\bvariants\s*:\s*\{/)
  if (start < 0) return {}
  const open = source.indexOf('{', start)
  const out: Record<string, string[]> = {}
  let depth = 0
  let group: string | undefined
  for (let i = open; i < source.length; i++) {
    const ch = source[i]
    // A quoted key (`"icon-sm": …`) is a key; any other string is a class list, skipped
    const quoted = depth <= 2 && /[\s{,]/.test(source[i - 1]) && source.slice(i).match(/^("[^"\n]+"|'[^'\n]+')\s*:/)
    if ((ch === '"' || ch === "'" || ch === '`') && !quoted) {
      const end = source.indexOf(ch, i + 1)
      i = end < 0 ? source.length : end
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) break
      if (depth === 1) group = undefined
    } else if (depth <= 2) {
      // A key at depth 1 is a variant group, at depth 2 one of its values
      const key = source.slice(i).match(/^([A-Za-z_$][\w$-]*|"[^"]+"|'[^']+')\s*:/)
      if (key && /[\s{,]/.test(source[i - 1])) {
        const name = key[1].replace(/^["']|["']$/g, '')
        if (depth === 1) {
          group = name
          out[group] = []
        } else if (group) out[group].push(name)
        i += key[0].length - 1
      }
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.length))
}

/** Component guidelines drafted from the components shadcn added to the project, one entry per file in `ui`. */
export function draftShadcnComponents(cwd: string, s: Shadcn): Record<string, unknown> {
  const dir = join(cwd, s.ui)
  if (!existsSync(dir)) return {}
  const out: Record<string, unknown> = {
    $about: `Drafted by tokenrails from the shadcn/ui components in ${s.ui}. Rewrite each usage as when to use it in this app.`,
  }
  for (const file of readdirSync(dir).sort()) {
    const m = file.match(/^([a-z0-9-]+)\.(tsx|jsx)$/)
    if (!m) continue
    const source = readFileSync(join(dir, file), 'utf8')
    const name = pascal(m[1])
    // Only components the file exports under that name
    if (!new RegExp(`\\b(function|const)\\s+${name}\\b`).test(source)) continue
    const known = KNOWN[m[1]]
    const props = cvaVariants(source)
    out[name] = {
      usage: known?.usage ?? `The ${name} component from shadcn/ui.`,
      import: `${s.importBase}/${m[1]}`,
      files: [posix.join(s.ui, file)],
      ...(known?.replaces ? { replaces: known.replaces } : {}),
      ...(Object.keys(props).length ? { props } : {}),
    }
  }
  return out
}
