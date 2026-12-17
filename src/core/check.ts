import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { readTokens } from '../adapters/index.js'
import { rules } from '../rules/index.js'
import type { Component } from './components.js'
import type { Config } from './config.js'
import type { Finding, TokenSet } from './types.js'

/** Every file a rule can read: stylesheets, components and markup. */
export const CHECKED = /\.(css|scss|tsx|jsx|html|vue|svelte|astro)$/

export function loadTokens(cwd: string, config: Config): TokenSet {
  const path = join(cwd, config.tokens)
  return readTokens(path, readFileSync(path, 'utf8'))
}

/** Every stylesheet and component under the included folders, skipping node_modules, build output and the compiled token file. */
export function sourceFiles(cwd: string, config: Config): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (CHECKED.test(name) && relative(cwd, path) !== config.tokens && !config.exclude.includes(relative(cwd, path))) out.push(path)
    }
  }
  for (const dir of config.include) walk(join(cwd, dir))
  return out
}

export function checkFile(file: string, css: string, tokens: TokenSet, config: Config, components: Component[] = []): Finding[] {
  const options = { runtime: config.runtime, components }
  return rules
    .filter((r) => !config.off.includes(r.id) && r.files.test(file))
    .flatMap((r) => r.check(file, css, tokens, options))
    .sort((a, b) => a.line - b.line)
}

export function format(f: Finding, cwd: string): string {
  const where = f.line ? `${relative(cwd, f.file)}:${f.line}` : relative(cwd, f.file)
  const fix = f.suggestion ? `\n    use ${f.suggestion}` : ''
  return `${where}  ${f.rule}  ${f.message}${fix}`
}
