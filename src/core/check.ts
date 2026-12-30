import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { isAbsolute, join, relative } from 'node:path'
import { readTokens } from '../adapters/index.js'
import { rules } from '../rules/index.js'
import { withoutComments } from './code.js'
import type { Component } from './components.js'
import type { Config } from './config.js'
import type { Finding, TokenSet } from './types.js'

/** Every file a rule can read: stylesheets, components and markup. */
export const CHECKED = /\.(css|scss|tsx|jsx|ts|js|mjs|cjs|html|vue|svelte|astro)$/

export function loadTokens(cwd: string, config: Config): TokenSet {
  const path = join(cwd, config.tokens)
  if (!existsSync(path))
    throw new Error(
      `No token file at ${config.tokens}. Point "tokens" in .tokenrails.json at your tokens (tokens.json, a CSS file of custom properties or tailwind.config.js), or run tokenrails init.`,
    )
  return readTokens(path, readFileSync(path, 'utf8'))
}

/** Whether `tokenrails check` reads this file: a stylesheet or component under an included folder, not excluded and not the token file. */
export function isSourceFile(cwd: string, config: Config, path: string): boolean {
  // Compare as forward-slash paths: on Windows relative() gives src\styles\tokens.css, the config src/styles/tokens.css
  const posix = (p: string) => p.replaceAll('\\', '/').replace(/^\.\//, '')
  const rel = posix(relative(cwd, path))
  const inside = (dir: string) => {
    const r = relative(join(cwd, dir), path)
    return r !== '' && !r.startsWith('..') && !isAbsolute(r)
  }
  const skipped = rel.split(/[\\/]/).some((part) => part === 'node_modules' || part === 'dist' || part.startsWith('.'))
  return (
    CHECKED.test(path) &&
    !skipped &&
    rel !== posix(config.tokens) &&
    rel !== (config.css && posix(config.css)) &&
    // An entry is a file or a folder (`src/components/ui`, also written `src/components/ui/**`)
    !config.exclude.map((e) => posix(e).replace(/\/(\*\*)?$/, '')).some((e) => rel === e || rel.startsWith(`${e}/`)) &&
    config.include.some(inside)
  )
}

/** Every stylesheet and component under the included folders, skipping node_modules, build output and the compiled token file. */
export function sourceFiles(cwd: string, config: Config): string[] {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (isSourceFile(cwd, config, path)) out.push(path)
    }
  }
  for (const dir of config.include) {
    if (!existsSync(join(cwd, dir)))
      throw new Error(`No folder at ${dir}. Point "include" in .tokenrails.json at the folders that hold your UI code, such as ["app", "components"].`)
    walk(join(cwd, dir))
  }
  return out
}

/**
 * Whether a file writes styles with StyleX, which no rule reads yet: a clean check says nothing about the values in its
 * `stylex.create({ … })`, and the person should hear that.
 */
export const usesStyleX = (file: string, source: string) =>
  /\.(tsx|jsx|ts|js|mjs|cjs)$/.test(file) && /\bfrom\s*['"]@stylexjs\/stylex['"]/.test(withoutComments(file, source))

/** Markup files that can hold `<style>` blocks: HTML pages, Vue, Svelte and Astro components. */
const MARKUP = /\.(html|vue|svelte|astro)$/

/**
 * The CSS inside a markup file's `<style>` blocks, at its own line numbers: everything outside the blocks is blanked,
 * line breaks kept, so a finding points at the line in the file.
 */
export function styleBlocks(source: string): string {
  let out = ''
  let last = 0
  const blank = (s: string) => s.replace(/[^\n]/g, ' ')
  for (const m of source.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style\s*>/gi)) {
    const start = m.index + m[1].length
    out += blank(source.slice(last, start)) + m[2]
    last = start + m[2].length
  }
  return out + blank(source.slice(last))
}

export function checkFile(file: string, css: string, tokens: TokenSet, config: Config, components: Component[] = []): Finding[] {
  const options = { runtime: config.runtime, components }
  const on = rules.filter((r) => !config.off.includes(r.id))
  // A page or component's <style> blocks get the stylesheet rules, which do not read markup themselves
  const styles = MARKUP.test(file) && /<style\b/i.test(css) ? styleBlocks(css) : undefined
  // A comment about a `<button>` or a colour is not one
  const code = withoutComments(file, css)
  return (
    [
      ...on.filter((r) => r.files.test(file)).flatMap((r) => r.check(file, code, tokens, options)),
      ...(styles === undefined
        ? []
        : on.filter((r) => !r.files.test(file) && r.files.test('style.css')).flatMap((r) => r.check(file, styles, tokens, options))),
    ]
      // css-in-js reports under the stylesheet rules it runs, so switching one off holds there too
      .filter((f) => !config.off.includes(f.rule))
      .sort((a, b) => a.line - b.line)
  )
}

export function format(f: Finding, cwd: string): string {
  // Forward slashes on every system, as the config and the agent write paths
  const file = relative(cwd, f.file).replaceAll('\\', '/')
  const where = f.line ? `${file}:${f.line}` : file
  const fix = f.suggestion ? `\n    use ${f.suggestion}` : ''
  const detail = f.detail ? `\n    ${f.detail}` : ''
  return `${where}  ${f.rule}  ${f.message}${fix}${detail}`
}
