import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Config } from './config.js'
import { hasNoValue } from './dtcg.js'
import type { TokenSet } from './types.js'

/**
 * The CSS custom properties a token file compiles to, so nobody edits the compiled file by hand. Only for token files
 * that aren't CSS already (tokens.json) and have one theme: a themed system keeps its own build.
 */
export function buildCss(set: TokenSet, from: string): string {
  if (set.source.startsWith('tailwind')) throw new Error(`${from} is a Tailwind config: Tailwind builds its own CSS.`)
  if (set.source.startsWith('css-variables')) throw new Error(`${from} is CSS already: there is nothing to build.`)
  if (set.tokens.some((t) => t.values?.length)) throw new Error(`${from} has themes, which tokenrails build doesn't write yet: keep your own build.`)
  // An alias to a token that isn't there has no CSS: name it in a comment rather than write a declaration browsers drop
  const lines = set.tokens.map((t) =>
    hasNoValue(t) ? `  /* --${t.name} left out: ${t.value.replaceAll('*/', '* /')} has no CSS value */` : `  --${t.name}: ${t.value};`,
  )
  return `/* Compiled from ${from} by tokenrails build. Do not edit. */\n:root {\n${lines.join('\n')}\n}\n`
}

/** Writes the compiled token CSS to the file `css` names in .tokenrails.json. */
export function writeCss(cwd: string, config: Config, set: TokenSet): string {
  if (!config.css) throw new Error('Name the compiled CSS file in .tokenrails.json first, for example "css": "src/styles/tokens.css".')
  writeFileSync(join(cwd, config.css), buildCss(set, config.tokens))
  return config.css
}
