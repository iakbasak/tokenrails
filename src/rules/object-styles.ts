import { refOf, suggestion } from '../core/suggest.js'
import type { Finding, Rule } from '../core/types.js'

/** A design value in a string: a colour, or a number with a unit. */
const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\([^)]*\)|-?\d*\.?\d+(?:px|rem|em|pt|ms|s|deg)\b/i

/**
 * Where an object is a set of styles: a variable named for them (`const styles = {`, `cardStyle: CSSProperties = {`),
 * React Native's `StyleSheet.create({`, MUI's `sx={{` and `makeStyles(`, and object syntax in styled-components and Emotion.
 * Inline `style={{ }}` is markup-values' job. Other objects are left alone: `{ width: 400 }` in a chart's options is not CSS.
 */
const START =
  /\b(?:const|let|var)\s+\w*[sS]tyles?\w*\s*(?::[^=\n]+)?=\s*\{|:\s*(?:React\.)?CSSProperties\s*=\s*\{|StyleSheet\.create\(\s*\{|\bsx=\{\s*\{|makeStyles\(\s*(?:\(\s*\w*\s*\)\s*=>\s*\(\s*)?\{|\bstyled(?:\.\w+|\([^()]*\))\(\s*\{|\bcss\(\s*\{/g

/** Style properties whose values are design values. A bare number in a sizing property is pixels. */
const COLOUR = /^(color|background(Color)?|border(Top|Right|Bottom|Left)?Color|borderColor|fill|stroke|outlineColor|shadowColor|tintColor)$/
const SIZE =
  /^(padding|margin)(Top|Right|Bottom|Left|Horizontal|Vertical|Block|Inline)?$|^(gap|rowGap|columnGap|top|right|bottom|left|width|height|minWidth|minHeight|maxWidth|maxHeight|fontSize|lineHeight|letterSpacing|borderRadius|border(Top|Bottom)?(Left|Right)?Radius|borderWidth)$/

/** The end of the object that starts at `open`, a `{`. */
function closing(source: string, open: number): number {
  let depth = 0
  let quote = ''
  for (let i = open; i < source.length; i++) {
    const c = source[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
    } else if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i
  }
  return source.length
}

/** Styles written as JavaScript objects (React Native, MUI, Emotion, a `styles` object): the same values as a stylesheet. */
export const objectStyles: Rule = {
  id: 'object-styles',
  description: 'Style objects in JavaScript use tokens, as stylesheets do.',
  files: /\.(tsx|jsx|ts|js|mjs|cjs)$/,
  check(file, source, tokens) {
    const findings: Finding[] = []
    let end = -1
    for (const m of source.matchAll(START)) {
      const open = m.index + m[0].length - 1
      if (open < end) continue
      end = closing(source, open)
      const body = source.slice(open, end)
      for (const d of body.matchAll(/(?<![\w$])([a-zA-Z]+)\s*:\s*(?:'([^'\n]*)'|"([^"\n]*)"|(-?\d*\.?\d+)(?![\w.]))/g)) {
        const [, prop, single, double, number] = d
        const text = single ?? double
        let raw: string | undefined
        if (text !== undefined && (COLOUR.test(prop) || SIZE.test(prop) || /shadow|transition|border$/i.test(prop))) raw = text.match(RAW)?.[0]
        else if (number !== undefined && SIZE.test(prop) && parseFloat(number) !== 0 && !(prop === 'lineHeight' && parseFloat(number) < 4)) raw = `${number}px`
        if (!raw) continue
        const css = prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/-(horizontal|vertical|block|inline)$/, '')
        findings.push({
          file,
          line: source.slice(0, open + d.index).split('\n').length,
          rule: this.id,
          message: `hand-written ${raw} in a style object (${prop})`,
          found: d[0],
          suggestion: suggestion(raw, css, tokens, refOf),
        })
      }
    }
    return findings
  },
}
