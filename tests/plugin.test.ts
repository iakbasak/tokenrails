import { spawnSync } from 'node:child_process'
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve('plugins/tokenrails')
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const pkg = json('package.json')
const manifest = json(join(root, '.claude-plugin/plugin.json'))
const marketplace = json('.claude-plugin/marketplace.json')
const script = join(root, 'hooks/check.sh')
const fixture = resolve('tests/fixtures/project')

// Runs the plugin's hook as Claude Code does: the event on stdin, the project in CLAUDE_PROJECT_DIR
function hook(project: string, file: string) {
  return spawnSync('sh', [script], {
    input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(project, file) } }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project, CLAUDE_PLUGIN_ROOT: root },
    encoding: 'utf8',
  })
}

function project(withConfig = true) {
  const dir = mkdtempSync(join(tmpdir(), 'tokenrails-plugin-'))
  cpSync(fixture, dir, { recursive: true })
  if (!withConfig) rmSync(join(dir, '.tokenrails.json'), { force: true })
  // The project's own Tokenrails: this build
  const bin = join(dir, 'node_modules', '.bin')
  mkdirSync(bin, { recursive: true })
  writeFileSync(join(bin, 'tokenrails'), `#!/bin/sh\nexec node "${resolve('dist/cli.js')}" "$@"\n`)
  chmodSync(join(bin, 'tokenrails'), 0o755)
  return dir
}

describe('Claude Code plugin', () => {
  it('has one version everywhere: npm, the plugin and the release its hook pins', () => {
    expect(manifest.version).toBe(pkg.version)
    expect(readFileSync(script, 'utf8')).toContain(`npx --yes tokenrails@${pkg.version} check --hook`)
    // The GitHub Action pins the same release
    expect(readFileSync('action.yml', 'utf8')).toContain(`tokenrails@\${VERSION:-${pkg.version}}`)
  })

  it('is listed in the marketplace under its own name', () => {
    expect(marketplace.plugins).toEqual([expect.objectContaining({ name: manifest.name, source: './plugins/tokenrails' })])
    expect(marketplace.plugins[0].description).toBe(manifest.description)
  })

  it('ships the skill that init copies, and npm ships it too', () => {
    expect(readFileSync(join(root, 'skills/tokenrails/SKILL.md'), 'utf8')).toMatch(/^---\nname: tokenrails\ndescription: /)
    expect(pkg.files).toContain('plugins/tokenrails/skills')
  })

  it('hooks every edit into the check script', () => {
    const hooks = json(join(root, 'hooks/hooks.json')).hooks.PostToolUse
    expect(hooks[0].matcher).toBe('Edit|MultiEdit|Write')
    expect(hooks[0].hooks[0].command).toBe('"${CLAUDE_PLUGIN_ROOT}"/hooks/check.sh')
  })

  it('reports findings to Claude with exit code 2', () => {
    const r = hook(project(), 'src/bad.css')
    expect(r.status).toBe(2)
    expect(r.stderr).toContain('use var(--space-4)')
  })

  it('passes a clean file', () => {
    expect(hook(project(), 'src/good.css').status).toBe(0)
  })

  it('does nothing in a project without .tokenrails.json', () => {
    const r = hook(project(false), 'src/bad.css')
    expect(r.status).toBe(0)
    expect(r.stderr).toBe('')
  })

  it('steps aside when the project already has the hook from tokenrails init', () => {
    const dir = project()
    mkdirSync(join(dir, '.claude'))
    writeFileSync(join(dir, '.claude/settings.json'), JSON.stringify({ hooks: { PostToolUse: [{ hooks: [{ command: 'npx tokenrails check --hook' }] }] } }))
    expect(hook(dir, 'src/bad.css').status).toBe(0)
  })
})
