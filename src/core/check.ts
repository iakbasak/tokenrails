import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { readTokens } from '../adapters/index.js'
import { rules } from '../rules/index.js'
import type { Config } from './config.js'
import type { Finding, TokenSet } from './types.js'

const STYLES = /\.(css|scss)$/

export function loadTokens(cwd: string, config: Config): TokenSet {
  const path = join(cwd, config.tokens)
  return readTokens(path, readFileSync(path, 'utf8'))
}

/** Every stylesheet under the included folders, skipping node_modules, build output and the compiled token file. */
export function stylesheets(cwd: string, config: Config): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (STYLES.test(name) && relative(cwd, path) !== config.tokens && !config.exclude.includes(relative(cwd, path))) out.push(path)
    }
  }
  for (const dir of config.include) walk(join(cwd, dir))
  return out
}

export function checkFile(file: string, css: string, tokens: TokenSet, config: Config): Finding[] {
  return rules.filter((r) => !config.off.includes(r.id)).flatMap((r) => r.check(file, css, tokens, config))
}

export function format(f: Finding, cwd: string): string {
  const where = f.line ? `${relative(cwd, f.file)}:${f.line}` : relative(cwd, f.file)
  const fix = f.suggestion ? `\n    use ${f.suggestion}` : ''
  return `${where}  ${f.rule}  ${f.message}${fix}`
}
