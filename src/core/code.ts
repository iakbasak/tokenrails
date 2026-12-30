const blank = (s: string) => s.replace(/[^\n]/g, ' ')

/**
 * JavaScript, TypeScript or JSX with its comments blanked, at the same lines and columns: `// a <button> here` is a note
 * about code, not a button, and the apostrophe in `// the reader's order` opens no string.
 *
 * A scan, not a parser. JSX text has apostrophes too (`<p>it's</p>`), so a quote opens a string only when it closes on
 * its line, as JavaScript requires; `//` after a colon is an address (`https://…`) in text, and
 * after a backslash the end of a regular expression.
 */
function withoutJsComments(source: string): string {
  let out = ''
  let i = 0
  // Where we are in template literals: for each open one, the brace depth of the `${…}` we are inside, or -1 in its text
  const templates: number[] = []
  const take = (end: number, comment = false) => {
    const part = source.slice(i, end)
    out += comment ? blank(part) : part
    i = end
  }
  while (i < source.length) {
    const c = source[i]
    const next = source[i + 1]
    const top = templates.length - 1
    if (templates[top] === -1) {
      if (c === '\\') take(i + 2)
      else if (c === '`') {
        templates.pop()
        take(i + 1)
      } else if (c === '$' && next === '{') {
        templates[top] = 0
        take(i + 2)
      } else take(i + 1)
      continue
    }
    if (c === '/' && next === '/' && !/[:\\]/.test(source[i - 1] ?? '')) {
      const end = source.indexOf('\n', i)
      take(end < 0 ? source.length : end, true)
    } else if (c === '/' && next === '*' && source.indexOf('*/', i + 2) >= 0) take(source.indexOf('*/', i + 2) + 2, true)
    else if (c === '"' || c === "'") take(i + (/^(["'])(?:\\.|(?!\1)[^\\\n])*\1/.exec(source.slice(i, lineEnd(source, i)))?.[0].length ?? 1))
    else {
      if (c === '`') templates.push(-1)
      else if (top >= 0 && c === '{') templates[top]++
      else if (top >= 0 && c === '}') templates[top] = templates[top] === 0 ? -1 : templates[top] - 1
      take(i + 1)
    }
  }
  return out
}

const lineEnd = (source: string, from: number) => {
  const end = source.indexOf('\n', from)
  return end < 0 ? source.length : end
}

/** A component, script or page without its comments, each at its own place. Stylesheets are left to designLines. */
export function withoutComments(file: string, source: string): string {
  if (/\.(tsx|jsx|ts|js|mjs|cjs)$/.test(file)) return withoutJsComments(source)
  if (!/\.(html|vue|svelte|astro)$/.test(file)) return source
  return (
    source
      .replace(/<!--[\s\S]*?-->/g, blank)
      .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi, (_, open, code, close) => open + withoutJsComments(code) + close)
      // Astro's code between the --- fences
      .replace(/^(\s*---\n)([\s\S]*?)(\n---)/, (whole, open, code, close) => (file.endsWith('.astro') ? open + withoutJsComments(code) + close : whole))
  )
}
