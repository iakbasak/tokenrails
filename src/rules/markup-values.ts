import { INLINE_STYLE, withoutComputed } from '../core/markup.js'
import { refOf, suggestion } from '../core/suggest.js'
import type { Finding, Rule, Token } from '../core/types.js'

/** A design value written by hand: a colour, or a number with a unit. */
const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\([^)]*\)|-?\d*\.?\d+(?:px|rem|em|pt|ms|s|deg)\b/i

/** Which CSS property a Tailwind utility sets, so the suggestion comes from the right token family. */
const UTILITIES: [RegExp, string][] = [
  [/^(bg|from|via|to)$/, 'background'],
  [/^(border|ring|outline|divide|decoration|accent|caret)(-[trblxy])?$/, 'border-color'],
  [/^(fill|stroke)$/, 'fill'],
  [/^text$/, 'color'],
  [
    /^(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|right|bottom|left|w|h|min-w|min-h|max-w|max-h|size|basis)$/,
    'padding',
  ],
  [/^rounded(-[a-z]+)?$/, 'border-radius'],
  [/^leading$/, 'line-height'],
  [/^tracking$/, 'letter-spacing'],
  [/^(shadow|drop-shadow)$/, 'box-shadow'],
  [/^(duration|delay)$/, 'transition-duration'],
  [/^z$/, 'z-index'],
  [/^font$/, 'font-weight'],
]

const propertyOf = (utility: string, value: string) => {
  // text-[13px] is a size, text-[#121212] a colour
  if (utility === 'text' && /\d(px|rem|em|pt)\b/.test(value)) return 'font-size'
  return UTILITIES.find(([re]) => re.test(utility))?.[1] ?? utility
}

/**
 * Tailwind v3 config tokens and v4 theme variables become utilities: colors.primary or --color-primary is `bg-primary`,
 * spacing.4 or --spacing-4 is `p-4`. Anything else stays an arbitrary var().
 */
function utilityFor(utility: string, token: Token) {
  if (token.utility !== undefined) return token.utility ? `${utility}-${token.utility}` : utility
  const theme = token.name.match(/^(color|spacing|radius|text|font-weight|shadow|leading|tracking)-(.+)$/)
  if (theme) return `${utility}-${theme[2]}`
  return `${utility}-[var(--${token.name})]`
}

/**
 * shadcn/ui and other Tailwind v4 setups define a colour twice: `--background` in :root (switched by .dark) and
 * `--color-background: var(--background)` in @theme, which is what makes `bg-background`. Name the utility, not the
 * arbitrary var().
 */
const themed = (tokens: Token[], token: Token) =>
  token.utility !== undefined || /^(color|spacing|radius|text|font-weight|shadow|leading|tracking)-/.test(token.name)
    ? token
    : (tokens.find((t) => t.name === `color-${token.name}` || t.name === `radius-${token.name}`) ?? token)

/** Black and white in a class: `bg-white`, `text-black/80`. Off a system that has its own colours, and wrong in dark mode. */
const MONO = /(?<![\w-])((?:[a-z-]+:)*)(bg|text|border|ring|outline|fill|stroke|from|via|to|divide)-(white|black)(?:\/\d+)?(?![\w-])/g

/** The class an inline style becomes with a Tailwind v3 token, which has no CSS variable to point at: padding-top → `pt`. */
const INLINE: [RegExp, string][] = [
  [/^background(-color)?$/, 'bg'],
  [/^(color|font-size)$/, 'text'],
  [/^border(-(top|right|bottom|left))?-color$/, 'border'],
  [/^padding$/, 'p'],
  [/^margin$/, 'm'],
  [/^(padding|margin)-(top|right|bottom|left)$/, ''],
  [/^(gap|width|height|top|right|bottom|left)$/, ''],
  [/^border-radius$/, 'rounded'],
  [/^font-weight$/, 'font'],
  [/^line-height$/, 'leading'],
  [/^letter-spacing$/, 'tracking'],
  [/^box-shadow$/, 'shadow'],
]

function inlineFix(css: string, token: Token) {
  if (token.utility === undefined) return refOf(token)
  const hit = INLINE.find(([re]) => re.test(css))
  if (!hit) return refOf(token)
  const side = css.match(/^(padding|margin)-(top|right|bottom|left)$/)
  const utility = side ? `${side[1][0]}${side[2][0]}` : hit[1] || { width: 'w', height: 'h' }[css] || css
  return `the class ${utilityFor(utility, token)}`
}

/** Inline-style properties where React adds px to a bare number. */
const PX =
  /^(padding|margin)(-(top|right|bottom|left))?$|^(gap|row-gap|column-gap|width|height|min-width|min-height|max-width|max-height|top|right|bottom|left|font-size|border-radius|letter-spacing)$/

/** A colour from Tailwind's default palette: bg-red-500, text-slate-900. */
const PALETTE =
  /(?<![\w-])((?:[a-z-]+:)*)(bg|text|border|ring|outline|fill|stroke|from|via|to|divide|decoration|accent|caret|shadow)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(50|[1-9]00|950)(?![\w-])/g

/** Spacing utilities that take a key of the spacing scale: p-4, -mt-2, gap-x-6. Width and height have scales of their own. */
const SPACING =
  /(?<![\w-])((?:[a-z-]+:)*)-?(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|right|bottom|left)-(\d+(?:\.\d+)?|px)(?![\w./-])/g

export const markupValues: Rule = {
  id: 'markup-values',
  description: 'No hand-written colours or sizes in components: not in Tailwind arbitrary classes, not in inline styles.',
  files: /\.(tsx|jsx|html|vue|svelte|astro)$/,
  check(file, source, tokens) {
    const findings: Finding[] = []
    source.split('\n').forEach((text, i) => {
      const line = i + 1
      // Tailwind arbitrary values: bg-[#3b3fd8], p-[16px], text-[13px], hover:rounded-[10px]
      for (const m of text.matchAll(/(?<![\w-])((?:[a-z-]+:)*)(-?[a-z][a-z-]*?)-\[([^\]\s]+)\]/g)) {
        const [whole, , utility, value] = m
        if (value.startsWith('var(')) continue
        // Tailwind writes spaces in an arbitrary value as underscores: bg-[oklch(0.97_0_0)], p-[4px_8px]
        const spaced = value.replaceAll('_', ' ')
        const first = spaced.match(RAW)?.[0]
        if (!first) continue
        // A shadow is one value, not the first of its lengths: shadow-[0_4px_12px_rgba(0,0,0,0.15)]
        const raw = /^(drop-)?shadow$/.test(utility) ? spaced : first
        findings.push({
          file,
          line,
          rule: this.id,
          message: `hand-written ${raw} in the class \`${whole}\``,
          found: whole,
          suggestion: suggestion(raw, propertyOf(utility, value), tokens, (t) => utilityFor(utility, themed(tokens.tokens, t))),
        })
      }
      // Tailwind's own palette, when the system doesn't name that colour: bg-red-500 next to a system with `danger`
      for (const m of text.matchAll(PALETTE)) {
        const colour = `${m[3]}-${m[4]}`
        if (tokens.tokens.some((t) => t.utility === colour || t.name === `color-${colour}` || t.name === colour)) continue
        findings.push({
          file,
          line,
          rule: this.id,
          message: `Tailwind's default colour ${colour} in the class \`${m[0]}\` is not in your system`,
          found: m[0],
        })
      }
      // Black and white, when the system has colours of its own and names neither
      const colours = tokens.tokens.some((t) => /^#|^rgb|^oklch|^hsl/.test(t.value))
      if (colours)
        for (const m of text.matchAll(MONO)) {
          const [whole, , utility, colour] = m
          if (tokens.tokens.some((t) => t.utility === colour || t.name === colour || t.name === `color-${colour}`)) continue
          findings.push({
            file,
            line,
            rule: this.id,
            message: `Tailwind's ${colour} in the class \`${whole}\` is not in your system`,
            found: whole,
            suggestion: suggestion(colour, propertyOf(utility, colour), tokens, (t) => utilityFor(utility, themed(tokens.tokens, t))),
          })
        }
      // A spacing class outside a Tailwind v3 scale that replaces Tailwind's own: p-5 when the config's spacing is 2, 4 and 6
      if (tokens.spacingScale)
        for (const m of text.matchAll(SPACING)) {
          const [whole, , utility, key] = m
          if (tokens.spacingScale.includes(key)) continue
          // Tailwind's default scale: a key is a quarter rem, px is 1px
          const px = key === 'px' ? '1px' : `${parseFloat(key) * 4}px`
          findings.push({
            file,
            line,
            rule: this.id,
            message: `\`${whole}\` is not on your spacing scale (${tokens.spacingScale.join(', ')})`,
            found: whole,
            suggestion: suggestion(px, 'padding', tokens, (t) => utilityFor(utility, t)),
          })
        }
    })
    // Inline styles: style={{ color: '#3b3fd8' }} or style="padding: 16px", on one line or several
    for (const m of source.matchAll(INLINE_STYLE)) {
      const body = m[1] ?? m[2]
      const start = m.index + m[0].indexOf(body)
      for (const d of withoutComputed(body).matchAll(/([a-zA-Z-]+)\s*:\s*['"]?([^,;'"}]+)/g)) {
        const [, prop, value] = d
        const line = source.slice(0, start + d.index).split('\n').length
        const css = prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
        // React reads a bare number as pixels in sizing properties: style={{ padding: 16 }} is 16px
        const px = m[1] !== undefined && PX.test(css) && /^\s*-?\d*\.?\d+\s*$/.test(value) && parseFloat(value) !== 0 ? `${value.trim()}px` : undefined
        const raw = px ?? value.match(RAW)?.[0]
        if (!raw) continue
        findings.push({
          file,
          line,
          rule: this.id,
          message: `hand-written ${raw} in an inline style (${css})`,
          found: `${prop}: ${value.trim()}`,
          suggestion: suggestion(raw, css, tokens, (t) => inlineFix(css, t)),
        })
      }
    }
    return findings
  },
}
