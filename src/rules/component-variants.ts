import { isOwnFile } from '../core/components.js'
import { blocks } from '../core/css.js'
import { attr, classes, elements } from '../core/markup.js'
import type { Finding, Rule } from '../core/types.js'

const oneOf = (values: string[]) => (values.length ? `one of ${values.join(', ')}` : undefined)

/**
 * Only the variants the guideline lists: `<Button variant="danger">` when Button has primary, secondary and ghost, or a
 * `card--pro` modifier the card does not have. A new variant is a change to the component, documented first.
 */
export const componentVariants: Rule = {
  id: 'component-variants',
  description: 'Components are used only with the prop values and modifiers their guideline lists.',
  files: /\.(css|scss|tsx|jsx|html|vue|svelte|astro)$/,
  check(file, source, _tokens, { components = [] }) {
    const findings: Finding[] = []
    const modded = components.filter((c) => c.class && c.modifiers)
    const unknown = (cls: string) =>
      modded.flatMap((c) => {
        const m = cls.match(new RegExp(`^${c.class}--([\\w-]+)$`))
        return m && !c.modifiers!.includes(m[1]) ? [{ c, modifier: m[1] }] : []
      })
    if (/\.s?css$/.test(file)) {
      const seen = new Set<string>()
      for (const block of blocks(source))
        for (const [, cls] of block.selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g))
          for (const { c, modifier } of unknown(cls)) {
            if (seen.has(cls)) continue
            seen.add(cls)
            findings.push({
              file,
              line: block.line,
              rule: this.id,
              message: `${c.name} has no modifier ${modifier}; add it to the component's guideline first`,
              found: `.${cls}`,
              suggestion: oneOf(c.modifiers!.map((m) => `${c.class}--${m}`)),
            })
          }
      return findings
    }
    for (const el of elements(source)) {
      for (const c of components.filter((c) => !c.class && c.name === el.tag && !isOwnFile(c, file)))
        for (const [prop, allowed] of Object.entries(c.props)) {
          const value = attr(el.attrs, prop)
          if (value === undefined || allowed.includes(value)) continue
          findings.push({
            file,
            line: el.line,
            rule: this.id,
            message: `${c.name} has no ${prop} "${value}"`,
            found: `${prop}="${value}"`,
            suggestion: oneOf(allowed),
          })
        }
      for (const cls of classes(el.attrs))
        for (const { c, modifier } of unknown(cls))
          findings.push({
            file,
            line: el.line,
            rule: this.id,
            message: `${c.name} has no modifier ${modifier}`,
            found: cls,
            suggestion: oneOf(c.modifiers!.map((m) => `${c.class}--${m}`)),
          })
    }
    return findings
  },
}
