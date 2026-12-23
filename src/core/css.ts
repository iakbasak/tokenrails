/**
 * Lines of a stylesheet with what isn't a design value removed: comments, `url()`, `@media`, `@container` and
 * `@supports` conditions, and the text a `content` property shows. Line numbers are kept.
 */
export function designLines(css: string): { line: number; text: string; raw: string }[] {
  const out: { line: number; text: string; raw: string }[] = []
  let inComment = false
  css.split('\n').forEach((raw, i) => {
    let text = raw
    if (inComment) {
      const end = text.indexOf('*/')
      if (end < 0) return
      text = text.slice(end + 2)
      inComment = false
    }
    text = text.replace(/\/\*.*?\*\//g, '')
    const open = text.indexOf('/*')
    if (open >= 0) {
      text = text.slice(0, open)
      inComment = true
    }
    text = text
      .replace(/@(media|container|supports)[^{]*\{/g, '{')
      .replace(/url\([^)]*\)/g, 'url()')
      // `content: "12px #fff"` is text on the page, not a size or a colour
      .replace(/(\bcontent\s*:\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '$1""')
    out.push({ line: i + 1, text, raw })
  })
  return out
}

/** A value with its tokens' names taken out, so `--flag-gb-red` is not read as the colour red. */
export const withoutVars = (text: string) => text.replace(/var\(--[\w-]+\)/g, 'var()')

/** Is this line declaring a custom property (a token definition), rather than using values? */
export const isDefinition = (text: string) => /^\s*--[\w-]+\s*:/.test(text)

/** One rule of a stylesheet: its full selector, the line it starts on, and the properties it sets. */
export interface Block {
  selector: string
  line: number
  properties: { property: string; line: number }[]
}

/**
 * The style rules of a stylesheet, with nested rules (SCSS, CSS nesting) given their full selector:
 * `.pricing { .card {} }` is `.pricing .card`. At-rules such as `@media` pass their parent's selector through.
 */
export function blocks(css: string): Block[] {
  const text = designLines(css)
    .map((l) => l.text)
    .join('\n')
  const out: Block[] = []
  const stack: (Block | undefined)[] = []
  let buffer = ''
  let start = 0
  const lineAt = (i: number) => text.slice(0, i).split('\n').length
  const declaration = () => {
    const m = buffer.match(/^\s*([a-zA-Z-]+)\s*:/)
    const top = stack[stack.length - 1]
    if (m && top) top.properties.push({ property: m[1].toLowerCase(), line: lineAt(start + buffer.search(/\S/)) })
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '{') {
      const prelude = buffer.trim()
      const parent = [...stack].reverse().find(Boolean)
      if (prelude.startsWith('@')) stack.push(parent && { ...parent, properties: [] })
      else {
        const selector = prelude
          .split(',')
          .flatMap((s) =>
            parent ? parent.selector.split(',').map((p) => (s.includes('&') ? s.replace(/&/g, p.trim()) : `${p.trim()} ${s.trim()}`)) : [s.trim()],
          )
          .join(', ')
        stack.push({ selector, line: lineAt(start + buffer.search(/\S/)), properties: [] })
      }
      const top = stack[stack.length - 1]
      if (top) out.push(top)
      buffer = ''
      start = i + 1
    } else if (c === ';' || c === '}') {
      declaration()
      if (c === '}') stack.pop()
      buffer = ''
      start = i + 1
    } else buffer += c
  }
  return out.filter((b) => b.properties.length)
}
