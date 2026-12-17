import { isOwnFile, lockedBy, propertyOfClass, type Component } from '../core/components.js'
import { blocks } from '../core/css.js'
import { classes, elements, styleProperties } from '../core/markup.js'
import type { Finding, Rule } from '../core/types.js'

/** What to change instead of overriding: a prop or modifier the component already has, or the component itself. */
function instead(c: Component): string | undefined {
  const props = Object.entries(c.props).map(([p, v]) => `${p} (${v.join(', ')})`)
  if (props.length) return `a ${c.name} prop: ${props.join('; ')}`
  if (c.class && c.modifiers?.length) return `a modifier: ${c.modifiers.map((m) => `${c.class}--${m}`).join(', ')}`
  return undefined
}

/** The last compound of a selector, the element it styles: `.card:hover` in `.pricing > .card:hover`. */
const subject = (selector: string) =>
  selector
    .trim()
    .split(/\s*[>+~]\s*|\s+/)
    .pop() ?? ''

/**
 * One component looks the same everywhere. A page that sets what a component owns (Card's padding, Button's background)
 * makes a one-off version of it: `<Card className="p-8">`, `style={{ padding: 32 }}`, or `.pricing .card { padding: … }`.
 */
export const componentOverrides: Rule = {
  id: 'component-overrides',
  description: "Pages don't override what a component owns, such as a card's padding.",
  files: /\.(css|scss|tsx|jsx|html|vue|svelte|astro)$/,
  check(file, source, _tokens, { components = [] }) {
    const findings: Finding[] = []
    const locked = components.filter((c) => c.locked.length)
    const report = (c: Component, line: number, found: string, property: string, where: string) =>
      findings.push({
        file,
        line,
        rule: this.id,
        message: `${where} overrides ${c.name}'s ${property}, which the component owns${instead(c) ? '' : '; change the component, or add a variant to its guideline'}`,
        found,
        suggestion: instead(c),
      })

    if (/\.s?css$/.test(file)) {
      for (const block of blocks(source))
        for (const c of locked.filter((c) => c.class))
          for (const selector of block.selector.split(',').map((s) => s.trim())) {
            const target = subject(selector).replace(/::?[\w-]+(\([^)]*\))?|\[[^\]]*\]/g, '')
            const own = new RegExp(`^\\.${c.class}(--[\\w-]+)?$`)
            const names = [...target.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => `.${m[1]}`)
            if (!names.some((n) => own.test(n))) continue
            // `.card`, `.card:hover`, `.card.card--featured` define the component; `.pricing .card` and `.card.plan` restyle it
            const defines = selector === subject(selector) && target === names.join('') && names.every((n) => own.test(n))
            if (defines && (!c.files.length || isOwnFile(c, file))) continue
            for (const { property, line } of block.properties) {
              const l = lockedBy(property, c.locked)
              if (l) report(c, line, `${selector} { ${property} }`, l, `\`${selector}\``)
            }
          }
      return findings
    }
    for (const el of elements(source)) {
      const names = classes(el.attrs)
      for (const c of locked.filter((c) => (c.class ? names.includes(c.class) : c.name === el.tag) && !isOwnFile(c, file))) {
        for (const cls of names) {
          const l = lockedBy(propertyOfClass(cls) ?? '', c.locked)
          if (l) report(c, el.line, cls, l, `The class ${cls}`)
        }
        for (const property of styleProperties(el.attrs)) {
          const l = lockedBy(property, c.locked)
          if (l) report(c, el.line, `style ${property}`, l, `An inline ${property}`)
        }
      }
    }
    return findings
  },
}
