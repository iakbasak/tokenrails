import { blocks, designLines, isDefinition, withoutVars } from '../core/css.js'
import { gapNote, normalize, refOf, suggestion } from '../core/suggest.js'
import type { Finding, Rule, Token } from '../core/types.js'
import { NAMED_COLOURS } from '../core/named-colours.js'

export const checks: [RegExp, string][] = [
  [/#[0-9a-f]{3,8}\b/i, 'hex colour'],
  [/\b(rgba?|hsla?|oklch|oklab|lab|lch|color|color-mix)\(/i, 'colour function'],
  [/:\s*[^;]*\b(white|black|red|blue|green|gray|grey)\b/i, 'named colour'],
  // Any other CSS colour name, but only where a colour goes: `orange` or `tan` elsewhere may be a name of its own
  [
    new RegExp(
      `(?<=(?:^|[;{\\s])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|caret-color|accent-color|text-decoration(?:-color)?|column-rule(?:-color)?|box-shadow|text-shadow)\\s*:[^;]*)\\b(?:${Object.keys(
        NAMED_COLOURS,
      )
        .filter((n) => !/^(white|black|red|blue|green|gray|grey)$/.test(n))
        .join('|')})\\b`,
      'i',
    ),
    'named colour',
  ],
  [/-?\d*\.?\d+(px|rem|em|pt|ms|s|deg|turn|cqi|cqw|ch)\b/, 'raw length, time or angle'],
  [/font-weight:\s*(\d+|bold|normal)\b/, 'raw font weight'],
  [/opacity:\s*0?\.\d+/, 'raw opacity'],
  [/z-index:\s*(\d{2,}|[2-9])/, 'raw z-index'],
]

/**
 * Lines of the visually-hidden pattern (`.sr-only`): a block that clips itself away and is 1px wide and high, so screen
 * readers still read it. Its 1px and -1px are part of the technique, not a size to take from the scale.
 */
function visuallyHiddenLines(css: string): Set<number> {
  const lines = new Set<number>()
  for (const b of blocks(css)) {
    const has = (p: string) => b.properties.some((x) => x.property === p)
    if (!(has('clip') || has('clip-path')) || !has('width') || !has('height')) continue
    for (const x of b.properties) if (/^(width|height|margin|padding|border|border-width|inset|top|left)$/.test(x.property)) lines.add(x.line)
  }
  return lines
}

/** A font stack, compared without quotes, case or spaces: `"Inter", sans-serif` is `inter,sans-serif`. */
const stack = (v: string) =>
  v
    .replace(/['"]/g, '')
    .replace(/\s*,\s*/g, ',')
    .trim()
    .toLowerCase()

/** The system's font family tokens: named for fonts and holding a font name, not a size or weight. */
const fontTokens = (tokens: Token[]) =>
  tokens.filter(
    (t) => /font|family|typeface/i.test(t.name) && !/size|weight|leading|line|tracking/i.test(t.name) && /[a-z]/i.test(t.value) && !/^\d/.test(t.value),
  )

export const rawValues: Rule = {
  files: /\.(css|scss)$/,
  id: 'raw-values',
  description: 'Colours, sizes, durations, angles, weights, opacities and z-indexes must be tokens.',
  check(file, css, tokens) {
    const findings: Finding[] = []
    const hidden = visuallyHiddenLines(css)
    const fonts = fontTokens(tokens.tokens)
    for (const { line, text } of designLines(css)) {
      if (isDefinition(text)) continue
      // Custom properties are local-tokens' job, so a value is reported once
      let bare = withoutVars(text).replace(/--[\w-]+\s*:[^;{}]*;?/g, '')
      // A whole value that is a token, such as a shadow, is one finding for the token, not one per number in it
      for (const d of bare.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/g)) {
        const value = d[2].replace(/\s*!important\s*$/, '').trim()
        if (!/\s|\(/.test(value) || !checks.some(([re]) => re.test(`: ${value}`))) continue
        const token = tokens.tokens.find((t) => normalize(t.value) === normalize(value))
        if (!token) continue
        findings.push({ file, line, rule: this.id, message: `raw value in \`${d[0].trim()}\``, found: value, suggestion: refOf(token) })
        bare = bare.replace(d[0], ' '.repeat(d[0].length))
      }
      // A font named by hand where the system has font tokens: only when it has them, so a system without type tokens stays quiet
      const family = fonts.length ? bare.match(/font-family\s*:\s*([^;{}]+)/) : null
      if (family && !/^(inherit|initial|unset|revert)$|var\(/.test(family[1].trim())) {
        const value = family[1].replace(/\s*!important\s*$/, '').trim()
        const token = fonts.find((t) => stack(t.value) === stack(value))
        findings.push({
          file,
          line,
          rule: this.id,
          message: `font ${value} in \`font-family: ${value}\``,
          found: value,
          suggestion: token ? refOf(token) : undefined,
          ...(token
            ? {}
            : { detail: `The system's fonts: ${fonts.map((t) => `${refOf(t)}${t.usage ? ` (${t.usage})` : ''}`).join(', ')}. Use the one whose note fits.` }),
        })
      }
      for (const [re, what] of checks) {
        // Every occurrence on the line, so `padding: 16px; font-size: 16px` reports both
        for (const m of bare.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) {
          const found = m[0].replace(/^:\s*|font-weight:\s*|opacity:\s*|z-index:\s*/g, '').trim()
          if (hidden.has(line) && /^-?1px$/.test(found)) continue
          // Zero is zero in any unit: `margin: 0px` is `margin: 0`
          if (/^-?0*\.?0+[a-z]+$/i.test(found)) continue
          const declaration = bare.slice(0, m.index).split(/[;{]/).pop() + m[0]
          const property = declaration.trim().split(':')[0]
          const fix = suggestion(found, property, tokens, refOf)
          const gap = fix ? undefined : gapNote(found, property, tokens, refOf)
          findings.push({
            file,
            line,
            rule: this.id,
            message: `${what} ${found} in \`${declaration.trim().replace(/\s+/g, ' ')}\``,
            found,
            suggestion: fix,
            ...(gap ? { detail: gap } : {}),
          })
        }
      }
    }
    return findings
  },
}
