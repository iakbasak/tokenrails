import type { Finding, Rule } from '../core/types.js'
import { localTokens } from './local-tokens.js'
import { rawValues } from './raw-values.js'
import { undefinedVariable } from './undefined-variable.js'

/**
 * The tags of CSS written in JavaScript: styled.div`…`, styled(Link)`…`, styled.a.attrs({})`…`, css`…`, createGlobalStyle`…`,
 * with TypeScript type arguments anywhere they go: styled.article<{ $error: boolean }>`…`, styled(Button)<Props>`…`.
 */
const GENERIC = String.raw`(?:<(?:[^<>\`]|<(?:[^<>\`]|<[^<>\`]*>)*>)*>)?`
const TAG = new RegExp(
  String.raw`(?<![\w$.])(?:styled(?:\.\w+|\([^()\`]*\))${GENERIC}(?:\.(?:attrs|withConfig)${GENERIC}\((?:[^()\`]|\((?:[^()\`]|\([^()\`]*\))*\))*\)${GENERIC})*|css|createGlobalStyle|injectGlobal|keyframes)\s*\``,
  'g',
)

/**
 * The CSS of every tagged template in a file, at the same lines and columns, with everything else blanked. An interpolation
 * `${…}` keeps its text in parentheses, so `${(p) => (p.round ? '999px' : …)}` is still read, under the property it sets.
 */
export function templateCss(source: string): string | undefined {
  const out = source.replace(/[^\n]/g, ' ').split('')
  let found = false
  for (const m of source.matchAll(TAG)) {
    let i = m.index + m[0].length
    let depth = 0
    for (; i < source.length; i++) {
      const c = source[i]
      if (depth === 0 && c === '`') break
      if (depth === 0 && c === '$' && source[i + 1] === '{') {
        depth = 1
        out[i] = ' '
        out[++i] = '('
        continue
      }
      if (depth > 0 && c === '{') depth++
      if (depth > 0 && c === '}' && --depth === 0) {
        out[i] = ')'
        continue
      }
      out[i] = c
    }
    found = true
  }
  return found ? out.join('') : undefined
}

/**
 * String constants that a template interpolates: `const LIFT = "translateY(-2px)"` and then `transform: ${LIFT};`.
 * Each is read as a declaration of the property it is used for, at the line of the constant.
 */
export function constantsCss(source: string, css: string): string {
  const lines = source.split('\n').map(() => '')
  for (const m of source.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*string\s*)?=\s*(?:'([^'\n]*)'|"([^"\n]*)"|`([^`$]*)`)/g)) {
    const [, name, a, b, c] = m
    // Only constants a style template uses; templateCss turns `${NAME}` into `(NAME)`
    const at = new RegExp(String.raw`(?:([a-z-]+)\s*:[^;{}]*)?\(\s*${name.replace(/\$/g, '\\$')}\s*\)`).exec(css)
    if (!at) continue
    const line = source.slice(0, m.index).split('\n').length - 1
    lines[line] = `${at[1] ?? 'value'}: ${a ?? b ?? c};`
  }
  return lines.join('\n')
}

/** CSS-in-JS (styled-components, Emotion, Linaria): the stylesheet rules, run on the CSS inside tagged templates. */
export const cssInJs: Rule = {
  id: 'css-in-js',
  description: 'CSS written in JavaScript follows the same rules as a stylesheet.',
  files: /\.(tsx|jsx|ts|js|mjs|cjs)$/,
  check(file, source, tokens, options) {
    if (!/\bstyled\b|\bcss`|\bcss\s*`|createGlobalStyle|injectGlobal|keyframes/.test(source)) return []
    const css = templateCss(source)
    if (!css) return []
    const findings: Finding[] = []
    for (const rule of [rawValues, localTokens, undefinedVariable]) findings.push(...rule.check(file, css, tokens, options))
    findings.push(...rawValues.check(file, constantsCss(source, css), tokens, options))
    return findings
  },
}
