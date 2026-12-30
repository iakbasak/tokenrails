/** One element or component tag in a component file: `<Button variant="primary">`. */
export interface Element {
  tag: string
  /** Everything between the tag name and the closing `>`. */
  attrs: string
  line: number
  /** Where the opening tag starts and ends in the source. */
  start: number
  end: number
  /** Written `<x />`, so nothing is inside it. */
  selfClosing: boolean
}

/**
 * Does the character open a string? Within braces, an apostrophe that doesn't close on its line is text:
 * `endContent={<p>it's</p>}`. An attribute's own value (`class="a\n b"`) and a template may span lines.
 */
function opensString(source: string, i: number, depth: number): boolean {
  const c = source[i]
  if (c === '`') return true
  if (c !== '"' && c !== "'") return false
  if (depth <= 0) return true
  const close = source.indexOf(c, i + 1)
  const line = source.indexOf('\n', i)
  return close >= 0 && (line < 0 || close < line)
}

/**
 * The matches of an attribute that are the element's own, not those of an element inside one of its props: in
 * `<Button endContent={<Text type="supporting" />}>`, `type` is Text's.
 */
function own(attrs: string, attribute: RegExp): RegExpMatchArray[] {
  const matches = [...attrs.matchAll(attribute)]
  if (!matches.length) return matches
  const nested = new Set<number>()
  let depth = 0
  let quote = ''
  for (let i = 0; i < attrs.length; i++) {
    const c = attrs[i]
    if (depth > 0 || quote) nested.add(i)
    if (quote) {
      if (c === quote) quote = ''
    } else if (opensString(attrs, i, depth)) quote = c
    else if (c === '{') depth++
    else if (c === '}') depth--
  }
  return matches.filter((m) => !nested.has(m.index!))
}

/**
 * Every opening tag in JSX, HTML, Vue, Svelte or Astro. Tags may span lines and hold `{() => a > b}`.
 * `Array<Button>` and `useState<Plan>()` are TypeScript, not tags, and are skipped.
 */
export function elements(source: string): Element[] {
  const out: Element[] = []
  for (const m of source.matchAll(/<([A-Za-z][\w.:-]*)/g)) {
    if (/[\w$)\]]/.test(source[m.index - 1] ?? '')) continue
    let depth = 0
    let quote = ''
    let i = m.index + m[0].length
    for (; i < source.length; i++) {
      const c = source[i]
      if (quote) {
        if (c === quote) quote = ''
      } else if (opensString(source, i, depth)) quote = c
      else if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth <= 0) break
    }
    const raw = source.slice(m.index + m[0].length, i)
    out.push({
      tag: m[1],
      attrs: raw.replace(/\/$/, ''),
      line: source.slice(0, m.index).split('\n').length,
      start: m.index,
      end: i,
      selfClosing: /\/\s*$/.test(raw),
    })
  }
  return out
}

/** The literal value of an attribute: `variant="ghost"`, `variant={'ghost'}`. Undefined when it is missing or computed. */
export function attr(attrs: string, name: string): string | undefined {
  const [m] = own(attrs, new RegExp(`(?:^|\\s)${name}=(?:"([^"]*)"|'([^']*)'|\\{\\s*(?:"([^"]*)"|'([^']*)'|\`([^\`$]*)\`)\\s*\\})`, 'g'))
  return m ? m.slice(1).find((v) => v !== undefined) : undefined
}

/** Every class an element may have: from `class`/`className` strings, and the string literals inside `className={cn(...)}`. */
export function classes(attrs: string): string[] {
  const out: string[] = []
  for (const m of own(attrs, /(?:^|\s)(?:class|className|:class)=(?:"([^"]*)"|'([^']*)'|\{)/g)) {
    if (m[1] !== undefined || m[2] !== undefined) {
      out.push(...(m[1] ?? m[2]).split(/\s+/))
      continue
    }
    // A braced expression: collect its string literals
    let depth = 1
    let i = m.index! + m[0].length
    const start = i
    for (; i < attrs.length && depth; i++) {
      if (attrs[i] === '{') depth++
      else if (attrs[i] === '}') depth--
    }
    for (const s of attrs.slice(start, i).matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g))
      out.push(...(s[1] ?? s[2] ?? s[3]).replace(/\$\{[^}]*\}/g, ' ').split(/\s+/))
  }
  return out.filter(Boolean)
}

/**
 * An inline style, on one line or several: `style={{ … }}` or `style="…"`. A template's `${…}` may be inside: its
 * brace doesn't end the style.
 */
export const INLINE_STYLE = /(?:^|\s)style=(?:\{\{((?:\$\{[^{}]*\}|[^}])*)\}\}|"([^"]*)")/g

/** A style's text with what `${…}` computes blanked, at the same places. */
export const withoutComputed = (body: string) => body.replace(/\$\{[^{}]*\}/g, (s) => s.replace(/[^\n]/g, ' '))

/** The CSS properties an inline style sets: `style={{ paddingTop: 8 }}` sets `padding-top`. */
export function styleProperties(attrs: string): string[] {
  const [m] = own(attrs, INLINE_STYLE)
  if (!m) return []
  return [...withoutComputed(m[1] ?? m[2]).matchAll(/([a-zA-Z-]+)\s*:/g)].map(([, p]) => p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))
}

/** Elements with nothing inside them in HTML, which never get a closing tag. */
const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i

/**
 * Each element with the elements it sits inside, outermost first. Read from opening and closing tags, so it is a good
 * guess for HTML, JSX and templates, not a full parse.
 */
export function withAncestors(source: string): { el: Element; ancestors: Element[] }[] {
  const els = elements(source)
  const closes = [...source.matchAll(/<\/([A-Za-z][\w.:-]*)\s*>/g)].map((m) => ({ tag: m[1], at: m.index }))
  const out: { el: Element; ancestors: Element[] }[] = []
  const stack: Element[] = []
  let c = 0
  for (const el of els) {
    for (; c < closes.length && closes[c].at < el.start; c++) {
      const i = stack.map((s) => s.tag).lastIndexOf(closes[c].tag)
      if (i >= 0) stack.length = i
    }
    out.push({ el, ancestors: [...stack] })
    if (!el.selfClosing && !VOID.test(el.tag)) stack.push(el)
  }
  return out
}
