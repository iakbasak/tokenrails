/**
 * Lines of a stylesheet with what isn't a design value removed: comments, `url()`,
 * `@media` and `@container` conditions. Line numbers are kept.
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
    text = text.replace(/@(media|container)[^{]*\{/g, '{').replace(/url\([^)]*\)/g, 'url()')
    out.push({ line: i + 1, text, raw })
  })
  return out
}

/** A value with its tokens' names taken out, so `--flag-gb-red` is not read as the colour red. */
export const withoutVars = (text: string) => text.replace(/var\(--[\w-]+\)/g, 'var()')

/** Is this line declaring a custom property (a token definition), rather than using values? */
export const isDefinition = (text: string) => /^\s*--[\w-]+\s*:/.test(text)
