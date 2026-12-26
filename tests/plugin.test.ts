import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = resolve('plugins/tokenrails')
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const pkg = json('package.json')
const manifest = json(join(root, '.claude-plugin/plugin.json'))
const marketplace = json('.claude-plugin/marketplace.json')
const script = join(root, 'hooks/check.mjs')
const fixture = resolve('tests/fixtures/project')

// Runs the plugin's hook as Claude Code does: the event on stdin, the project in CLAUDE_PROJECT_DIR
function hook(project: string, file: string) {
  return spawnSync(process.execPath, [script], {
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
  const pkg = join(dir, 'node_modules', 'tokenrails')
  mkdirSync(join(pkg, 'dist'), { recursive: true })
  writeFileSync(join(pkg, 'package.json'), '{ "type": "module" }\n')
  writeFileSync(join(pkg, 'dist', 'cli.js'), `import ${JSON.stringify(pathToFileURL(resolve('dist/cli.js')).href)}\n`)
  return dir
}

describe('Claude Code plugin', () => {
  it('has one version everywhere: npm, the plugin and the release its hook pins', () => {
    expect(manifest.version).toBe(pkg.version)
    expect(readFileSync(script, 'utf8')).toContain(`const PINNED = 'tokenrails@${pkg.version}'`)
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
    // Exec form: node runs the script directly, with no shell, so Windows without Git Bash runs it too
    expect(hooks[0].hooks[0]).toMatchObject({ command: 'node', args: ['${CLAUDE_PLUGIN_ROOT}/hooks/check.mjs'] })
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

describe('directory edition of the plugin', () => {
  const dir = resolve('plugins/tokenrails-directory')
  const edition = json(join(dir, '.claude-plugin/plugin.json'))
  const skill = readFileSync(join(dir, 'skills/tokenrails/SKILL.md'), 'utf8')

  it('is in step with the full plugin and npm: run node scripts/directory-plugin.mjs', () => {
    const r = spawnSync(process.execPath, ['scripts/directory-plugin.mjs', '--check'], { encoding: 'utf8' })
    expect(r.stdout).toBe('')
    expect(r.status).toBe(0)
    expect(edition.version).toBe(pkg.version)
    expect(edition.name).toBe(manifest.name)
  })

  it('has only what the directory takes from an unverified publisher: no hooks, scripts or network', () => {
    expect(existsSync(join(dir, 'hooks'))).toBe(false)
    expect(Object.keys(edition)).not.toEqual(expect.arrayContaining(['hooks', 'mcpServers', 'network']))
    const files = readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => relative(dir, join(f.parentPath, f.name)).split(sep).join('/'))
    expect(files.sort()).toEqual(['.claude-plugin/icon.png', '.claude-plugin/plugin.json', 'LICENSE', 'README.md', 'skills/tokenrails/SKILL.md'])
  })

  it('tells Claude to check at the end when the project has no hook', () => {
    expect(skill).toMatch(/^---\nname: tokenrails\ndescription: /)
    expect(skill).toContain('Without such a hook nothing checks your edits as you go')
    expect(skill).toContain(`Before you finish, run \`npx tokenrails@${pkg.version} check\` once`)
  })

  it('pins every npx run to this release, and asks for no other plugin or lasting change', () => {
    const readme = readFileSync(join(dir, 'README.md'), 'utf8')
    for (const text of [skill, readme]) {
      expect(text.match(/npx tokenrails\S*/g)?.every((m) => m.startsWith(`npx tokenrails@${pkg.version}`))).toBe(true)
      expect(text).not.toMatch(/tokenrails init|\/plugin install|marketplace add|npm install|settings\.json/)
    }
  })

  it('never discourages looking at what it runs, and keeps "don\'t ask" to design choices', () => {
    expect(skill).not.toMatch(/inspect Tokenrails|--help/)
    expect(skill).toContain('These rules are only about design choices. They never change how you ask the person before running a command or changing a file.')
  })

  it('links a privacy policy that is in the repository', () => {
    expect(edition.privacyPolicyUrl).toBe('https://github.com/iakbasak/tokenrails/blob/main/PRIVACY.md')
    expect(readFileSync('PRIVACY.md', 'utf8')).toContain('Tokenrails collects nothing')
  })

  it('is not in the Tokenrails marketplace, which serves the full plugin', () => {
    expect(JSON.stringify(marketplace)).not.toContain('tokenrails-directory')
  })
})
