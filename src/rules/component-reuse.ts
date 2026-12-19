import { aboutComponent, howToUse, isOwnFile, lockedBy, type Component } from '../core/components.js'
import { blocks } from '../core/css.js'
import { attr, classes, withAncestors, type Element } from '../core/markup.js'
import type { Finding, Rule } from '../core/types.js'

/**
 * An element nobody sees, so no component stands for it: `<input type="hidden">`, and the hidden file picker that a
 * drop area or upload button opens (`<input type="file" hidden>`, or hidden with sr-only or display: none).
 */
function invisible(tag: string, attrs: string): boolean {
  if (tag !== 'input') return false
  const type = attr(attrs, 'type')
  if (type === 'hidden') return true
  if (type !== 'file') return false
  const hidden = /(?:^|\s)hidden(?:[\s=]|$)/.test(attrs) || /display:\s*['"]?none/.test(attrs)
  return hidden || classes(attrs).some((c) => /^(sr-only|visually-hidden|hidden)$/.test(c))
}

/** Whether an element is one of these components or a part of one: it is the component's tag or carries its class, or a BEM part of it (`seg__item`). */
function isComponent(el: Element, components: Component[]): boolean {
  const own = classes(el.attrs)
  return components.some((o) => el.tag === o.name || own.some((k) => k === classOf(o) || k.startsWith(`${classOf(o)}__`)))
}

/** The class name a component goes by: `card`, or `icon-button` for `<IconButton>`. */
export const classOf = (c: Component) => c.class ?? c.name.replace(/(?<=[a-z0-9])([A-Z])/g, '-$1').toLowerCase()

/**
 * Reuse before you rebuild. In components: a `<button>` written by hand where the system has `<Button>` (or a `button`
 * class). In stylesheets: a look-alike class such as `.pricing-card` that sets what the card component owns.
 */
export const componentReuse: Rule = {
  id: 'component-reuse',
  description: 'Use the existing component instead of writing a new one.',
  files: /\.(css|scss|tsx|jsx|html|vue|svelte|astro)$/,
  check(file, source, _tokens, { components = [] }) {
    const findings: Finding[] = []
    // A component's own files are the system's building blocks: IconButton renders a <button>, Checkbox an <input>
    if (components.some((c) => isOwnFile(c, file))) return findings
    const mine = components
    if (/\.s?css$/.test(file)) {
      for (const block of blocks(source))
        for (const [, cls] of block.selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g))
          for (const c of mine) {
            const name = classOf(c)
            if (cls === name || !(cls.endsWith(`-${name}`) || cls.endsWith(`_${name}`))) continue
            const owned = [...new Set(block.properties.map((p) => lockedBy(p.property, c.locked)).filter(Boolean))]
            if (!owned.length) continue
            findings.push({
              file,
              line: block.line,
              rule: this.id,
              message: `.${cls} re-creates ${c.name} (${owned.join(', ')})`,
              found: `.${cls}`,
              suggestion: howToUse(c),
              detail: aboutComponent(c),
            })
          }
      return findings
    }
    for (const { el, ancestors } of withAncestors(source)) {
      const tag = el.tag.toLowerCase()
      if (tag !== el.tag || invisible(tag, el.attrs)) continue
      for (const c of mine.filter((c) => c.replaces.includes(tag))) {
        if (c.class && classes(el.attrs).includes(c.class)) continue
        // A segmented control's or a menu's own buttons belong to it, not to Button: they carry its class (`seg__item`),
        // or sit inside a component whose guideline lists them as parts. A <button> inside a Card is still the Button's.
        const others = mine.filter((o) => o !== c)
        if (isComponent(el, others)) continue
        if (
          ancestors.some((a) =>
            isComponent(
              a,
              others.filter((o) => o.parts.includes(tag)),
            ),
          )
        )
          continue
        findings.push({
          file,
          line: el.line,
          rule: this.id,
          message: c.class ? `<${tag}> without the class ${c.class}` : `hand-written <${tag}> where ${c.name} exists`,
          found: `<${tag}>`,
          suggestion: howToUse(c),
          detail: aboutComponent(c),
        })
      }
    }
    return findings
  },
}
