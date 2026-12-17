import { refOf, suggestToken } from '../core/suggest.js'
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
        if (value.startsWith('var(') || !RAW.test(value)) continue
        const raw = value.match(RAW)![0]
        const token = suggestToken(raw, propertyOf(utility, value), tokens)
        findings.push({
          file,
          line,
          rule: this.id,
          message: `hand-written ${raw} in the class \`${whole}\``,
          found: whole,
          suggestion: token ? utilityFor(utility, token) : undefined,
        })
      }
      // Inline styles: style={{ color: '#3b3fd8' }} or style="padding: 16px"
      for (const m of text.matchAll(/style=(?:\{\{([^}]*)\}\}|"([^"]*)")/g)) {
        const body = m[1] ?? m[2]
        for (const d of body.matchAll(/([a-zA-Z-]+)\s*:\s*['"]?([^,;'"}]+)/g)) {
          const [, prop, value] = d
          const raw = value.match(RAW)?.[0]
          if (!raw) continue
          const css = prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
          const token = suggestToken(raw, css, tokens)
          findings.push({
            file,
            line,
            rule: this.id,
            message: `hand-written ${raw} in an inline style (${css})`,
            found: `${prop}: ${value.trim()}`,
            suggestion: token ? inlineFix(css, token) : undefined,
          })
        }
      }
    })
    return findings
  },
}
