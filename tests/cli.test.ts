import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const cli = resolve('dist/cli.js')
const fixture = resolve('tests/fixtures/project')
const run = (cwd: string, args: string[], input?: string) => spawnSync('node', [cli, ...args], { cwd, input, encoding: 'utf8' })
// The fixture outside git: the hooks report only lines changed since the last commit, and in this repository the
// fixture's lines are all committed. Outside git every line counts, as in a project with no history
// It is reached through a link, as every temporary folder on macOS is (/var is a link to /private/var): the hook
// event names one path and the working directory the other
const loose = () => {
  const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
  cpSync(fixture, join(dir, 'real'), { recursive: true })
  symlinkSync(join(dir, 'real'), join(dir, 'link'), 'junction')
  return join(dir, 'link')
}

beforeAll(() => {
  expect(existsSync(cli), 'run npm run build first').toBe(true)
})

describe('cli', () => {
  it('check fails on raw values and names the token to use', () => {
    const r = run(fixture, ['check'])
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('src/bad.css:2')
    expect(r.stdout).toContain('use var(--system)')
  })

  it('in GitHub Actions, annotates each finding on its line and writes SARIF for code scanning', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-sarif-'))
    const r = run(fixture, ['check', '--format', 'github', '--sarif', join(dir, 'out.sarif')])
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('::error file=src/bad.css,line=2,title=Tokenrails raw-values::hex colour #3b3fd8 in `color: #3b3fd8`%0AUse var(--system).')
    // The option values are not read as files to check
    expect(r.stdout).not.toContain('out.sarif')
    const log = JSON.parse(readFileSync(join(dir, 'out.sarif'), 'utf8'))
    expect(log.version).toBe('2.1.0')
    const result = log.runs[0].results.find((x: { message: { text: string } }) => x.message.text.startsWith('hex colour #3b3fd8'))
    expect(result.ruleId).toBe('raw-values')
    expect(result.locations[0].physicalLocation).toEqual({ artifactLocation: { uri: 'src/bad.css' }, region: { startLine: 2 } })
    expect(log.runs[0].tool.driver.rules.map((x: { id: string }) => x.id)).toContain('raw-values')
  })

  it('on a pull request, checks only the stylesheets and components it changed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-changed-'))
    cpSync(fixture, dir, { recursive: true })
    rmSync(join(dir, 'src/bad.css'))
    const git = (...a: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' })
    git('init', '-q')
    git('add', '.')
    git('commit', '-qm', 'base')
    // Nothing changed yet: nothing to check, and an empty SARIF so code scanning sees earlier findings fixed
    let r = run(dir, ['check', '--changed', 'HEAD', '--sarif', 'out.sarif'])
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('no stylesheet or component changed since HEAD')
    expect(JSON.parse(readFileSync(join(dir, 'out.sarif'), 'utf8')).runs[0].results).toEqual([])
    // The pull request adds a stylesheet and a README; Button.tsx, off the system but unchanged, is left alone
    writeFileSync(join(dir, 'src/new.css'), '.x {\n  color: #3b3fd8;\n}\n')
    writeFileSync(join(dir, 'README.md'), 'changed\n')
    git('add', '.')
    git('commit', '-qm', 'pr')
    r = run(dir, ['check', '--changed', 'HEAD~1'])
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('src/new.css:2')
    expect(r.stdout).not.toContain('Button.tsx')
    expect(r.stdout).not.toContain('README')
  })

  it('draft writes a first token file from the stylesheets, and never overwrites one', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-draft-'))
    mkdirSync(join(dir, 'src'))
    writeFileSync(join(dir, 'src/a.css'), '.a { padding: 16px; color: #3b3fd8; }\n.b { margin: 16px; background: #3b3fd8; }\n')
    let r = run(dir, ['draft'])
    expect(r.stdout).toContain('Drafted design/tokens.json from 1 stylesheet(s): 1 color, 1 space.')
    // The draft is JSON: say how its tokens reach the page
    expect(r.stdout).toContain('Set "css" in .tokenrails.json to a new stylesheet, such as "src/tokens.css", run npx tokenrails build')
    expect(JSON.parse(readFileSync(join(dir, 'design/tokens.json'), 'utf8'))['space-16'].$value).toBe('16px')
    // check now names the drafted tokens
    expect(run(dir, ['check']).stdout).toContain('use var(--space-16)')
    r = run(dir, ['draft'])
    expect(r.stdout).toContain('Drafted design/tokens.draft.json')
  })

  it('add writes nothing into an installed package, but does into a linked workspace package', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-package-'))
    const css = ':root {\n  --space-4: 16px;\n}\n'
    mkdirSync(join(dir, 'node_modules/@acme/theme'), { recursive: true })
    mkdirSync(join(dir, 'packages/tokens'), { recursive: true })
    writeFileSync(join(dir, 'node_modules/@acme/theme/theme.css'), css)
    writeFileSync(join(dir, 'packages/tokens/theme.css'), css)
    symlinkSync(join(dir, 'packages/tokens'), join(dir, 'node_modules/@acme/tokens'), 'junction')
    const add = (tokens: string) => {
      writeFileSync(join(dir, '.tokenrails.json'), JSON.stringify({ tokens }))
      return run(dir, ['add', 'motion-fast', '180ms', 'Hover.'])
    }
    const installed = add('node_modules/@acme/theme/theme.css')
    expect(installed.status).toBe(2)
    expect(installed.stderr).toContain('belongs to an installed package')
    expect(readFileSync(join(dir, 'node_modules/@acme/theme/theme.css'), 'utf8')).toBe(css)
    expect(add('node_modules/@acme/tokens/theme.css').status).toBe(0)
    expect(readFileSync(join(dir, 'packages/tokens/theme.css'), 'utf8')).toContain('--motion-fast: 180ms;')
  })

  it('warns when the token file has no tokens, clean or not', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-empty-'))
    mkdirSync(join(dir, 'src'))
    writeFileSync(join(dir, '.tokenrails.json'), JSON.stringify({ tokens: 'tokens.css' }))
    writeFileSync(join(dir, 'tokens.css'), "@import './theme.css';\n")
    writeFileSync(join(dir, 'src/a.css'), '.a { display: flex; }\n')
    const warning = 'Warning: no tokens found in tokens.css'
    expect(run(dir, ['check']).stdout).toContain(warning)
    expect(run(dir, ['tokens']).stdout).toContain(warning)
    writeFileSync(join(dir, 'src/a.css'), '.a { padding: 24px; }\n')
    const r = run(dir, ['check'])
    expect(r.status).toBe(1)
    expect(r.stdout).toContain(warning)
    // On one line, the tokens are found and suggested
    writeFileSync(join(dir, 'tokens.css'), ':root { --space-6: 24px; --ink: #1c1c28; }\n')
    const found = run(dir, ['check']).stdout
    expect(found).toContain('use var(--space-6)')
    expect(found).not.toContain('Warning')
  })

  it('check says that StyleX styles were not read, instead of calling the file clean', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-stylex-'))
    mkdirSync(join(dir, 'src'))
    writeFileSync(join(dir, '.tokenrails.json'), JSON.stringify({ tokens: 'tokens.css' }))
    writeFileSync(join(dir, 'tokens.css'), ':root {\n  --space-4: 16px;\n}\n')
    writeFileSync(join(dir, 'src/a.tsx'), "import * as stylex from '@stylexjs/stylex'\nconst s = stylex.create({ a: { padding: 16 } })\n")
    let r = run(dir, ['check'])
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('Not checked: the StyleX styles (stylex.create, xstyle) in 1 file.')
    expect(r.stdout).not.toContain('tokens only')
    writeFileSync(join(dir, 'src/b.css'), '.a { padding: 16px; }\n')
    r = run(dir, ['check'])
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('src/b.css:1')
    expect(r.stdout).toContain('Not checked: the StyleX styles')
  })

  it('says which folder to change when the project has no src', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-no-src-'))
    mkdirSync(join(dir, 'app'))
    for (const cmd of ['draft', 'check']) {
      if (cmd === 'check') {
        mkdirSync(join(dir, 'design'))
        writeFileSync(join(dir, 'design/tokens.json'), '{ "space-4": { "$value": "16px" } }')
      }
      const r = run(dir, [cmd])
      expect(r.status).toBe(1)
      expect(r.stderr).toContain('No folder at src. Point "include" in .tokenrails.json')
    }
  })

  it('check passes a clean file', () => {
    const r = run(fixture, ['check', 'src/good.css'])
    expect(r.status).toBe(0)
    expect(r.stdout).toContain('1 file uses design-system tokens only')
  })

  it('in a Claude Code hook, reports to the agent with exit code 2', () => {
    const fixture = loose()
    const event = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(fixture, 'src/bad.css') } })
    const r = run(fixture, ['check', '--hook'], event)
    expect(r.status).toBe(2)
    expect(r.stderr).toContain('use var(--space-4)')
  })

  it('in a Codex hook, reads the files from the patch it applied and reports as additionalContext, not a failed edit', () => {
    const fixture = loose()
    const patch = ['*** Begin Patch', '*** Update File: src/good.css', '@@', '-a', '+b', '*** Update File: src/bad.css', '@@', '*** End Patch'].join('\n')
    const event = { hook_event_name: 'PostToolUse', cwd: fixture, tool_name: 'apply_patch', tool_input: { command: patch } }
    const r = run(fixture, ['check', '--hook'], JSON.stringify(event))
    // Codex turns exit code 2 into a failed tool call; exit 0 with additionalContext keeps the edit and tells the model
    expect(r.status).toBe(0)
    const out = JSON.parse(r.stdout)
    expect(out.hookSpecificOutput.hookEventName).toBe('PostToolUse')
    expect(out.hookSpecificOutput.additionalContext).toContain('your edit was saved')
    expect(out.hookSpecificOutput.additionalContext).toContain('src/bad.css:2')
    // A patch that only touches clean files, or files the check doesn't read, passes
    const clean = { ...event, tool_input: { command: '*** Begin Patch\n*** Update File: src/good.css\n*** Add File: README.md\n*** End Patch' } }
    const ok = run(fixture, ['check', '--hook'], JSON.stringify(clean))
    expect(ok.status).toBe(0)
    expect(ok.stdout).toBe('')
  })

  it('init --codex adds the config, the skill in .agents/skills and the hook in .codex/hooks.json, and is safe to run twice', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    run(dir, ['init', '--codex'])
    const r = run(dir, ['init', '--codex'])
    expect(r.stdout).toContain('/hooks')
    expect(readFileSync(join(dir, '.agents/skills/tokenrails/SKILL.md'), 'utf8')).toContain('name: tokenrails')
    const hooks = JSON.parse(readFileSync(join(dir, '.codex/hooks.json'), 'utf8'))
    expect(hooks.hooks.PostToolUse).toHaveLength(1)
    expect(hooks.hooks.PostToolUse[0].matcher).toBe('apply_patch|Edit|Write')
    expect(hooks.hooks.PostToolUse[0].hooks[0].command).toMatch(/^(npx )?tokenrails check --hook$/)
    expect(hooks.hooks.Stop).toHaveLength(1)
    expect(hooks.hooks.Stop[0].hooks[0].command).toMatch(/^(npx )?tokenrails check --stop$/)
    expect(existsSync(join(dir, '.claude'))).toBe(false)
    const agents = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(agents).toContain('npx tokenrails brief')
    expect(agents.match(/Tokenrails/g)).toHaveLength(1)
    expect(agents).toContain('go on without asking')
    // An older note is brought up to date, and what follows it is kept
    writeFileSync(join(dir, 'AGENTS.md'), '# Repo\n\n## Design system (Tokenrails)\n\nold text\n\n## Testing\n\nnpm test\n')
    run(dir, ['init', '--codex'])
    const again = readFileSync(join(dir, 'AGENTS.md'), 'utf8')
    expect(again).not.toContain('old text')
    expect(again).toContain('go on without asking')
    expect(again).toContain('# Repo\n')
    expect(again).toContain('## Testing\n\nnpm test')
  })

  it('before the agent finishes, sends it back once if a file it wrote this session is still off the system', () => {
    const fixture = loose()
    const session = `stop-${Date.now()}`
    const patch = '*** Begin Patch\n*** Update File: src/bad.css\n*** End Patch'
    run(
      fixture,
      ['check', '--hook'],
      JSON.stringify({ session_id: session, turn_id: 't', cwd: fixture, tool_name: 'apply_patch', tool_input: { command: patch } }),
    )
    const r = run(fixture, ['check', '--stop'], JSON.stringify({ session_id: session, turn_id: 't', stop_hook_active: false }))
    expect(r.status).toBe(0)
    const out = JSON.parse(r.stdout)
    expect(out.decision).toBe('block')
    expect(out.reason).toContain('src/bad.css:2')
    // Already sent back once: let it finish
    expect(run(fixture, ['check', '--stop'], JSON.stringify({ session_id: session, stop_hook_active: true })).stdout).toBe('')
    // A session that wrote nothing off the system finishes as it likes
    expect(run(fixture, ['check', '--stop'], JSON.stringify({ session_id: `${session}-clean` })).stdout).toBe('')
  })

  it('add writes a token the system lacks into the token file, with its note, and the check then accepts it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    const r = run(dir, ['add', 'motion-fast', '180ms', 'Hover and small state changes.'])
    expect(r.status).toBe(0)
    expect(readFileSync(join(dir, 'design/tokens.json'), 'utf8')).toContain('"motion-fast"')
    expect(run(dir, ['brief']).stdout).toMatch(/motion-fast 180ms: Hover and small state changes/)
    expect(run(dir, ['add', 'motion-fast', '200ms', 'Again.']).status).toBe(2)
    expect(run(dir, ['add', 'motion-slow', '400ms']).status).toBe(2)
  })

  it('before the agent finishes, also checks files it changed without the edit tools (git status), and init adds the Stop hook for Claude Code', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    spawnSync('git', ['init', '-q'], { cwd: dir })
    spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '-A'], { cwd: dir })
    spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'start'], { cwd: dir })
    // Written by a shell command: no Edit event, no record of the session
    writeFileSync(join(dir, 'src/shell.css'), '.x {\n  color: #123456;\n}\n')
    const r = run(dir, ['check', '--stop'], JSON.stringify({ session_id: `shell-${Date.now()}` }))
    expect(JSON.parse(r.stdout).reason).toContain('src/shell.css:2')
    run(dir, ['init'])
    const settings = JSON.parse(readFileSync(join(dir, '.claude/settings.json'), 'utf8'))
    expect(settings.hooks.Stop[0].hooks[0].command).toMatch(/tokenrails check --stop$/)
  })

  it('in a hook, checks components too', () => {
    const fixture = loose()
    const r = run(fixture, ['check', '--hook'], JSON.stringify({ tool_input: { file_path: join(fixture, 'src/Button.tsx') } }))
    expect(r.status).toBe(2)
    expect(r.stderr).toContain('bg-[#3b3fd8]')
    expect(r.stderr).toContain('use bg-[var(--system)]')
  })

  it('in a project with history, sends back only the lines the agent changed, not the old findings in the file', () => {
    const dir = loose()
    const git = (...a: string[]) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' })
    git('init', '-q')
    git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'x', '--allow-empty')
    git('add', '-A')
    git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'old')
    const file = join(dir, 'src/bad.css')
    const before = run(dir, ['check', '--hook'], JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: file } }))
    // Nothing changed yet: the old findings stay for a full check, not for every edit
    expect(before.status).toBe(0)
    writeFileSync(file, readFileSync(file, 'utf8') + '.new { margin: 24px; }\n')
    const after = run(dir, ['check', '--hook'], JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: file } }))
    expect(after.status).toBe(2)
    expect(after.stderr).toContain('24px')
    expect(after.stderr).not.toContain('src/bad.css:2 ')
    // A full check still lists everything
    expect(run(dir, ['check']).stdout).toContain('src/bad.css:2 ')
  })

  it('in a hook, ignores files it does not read', () => {
    const r = run(fixture, ['check', '--hook'], JSON.stringify({ tool_input: { file_path: join(fixture, 'README.md') } }))
    expect(r.status).toBe(0)
  })

  it('in a hook, skips the files a full check skips: excluded files and files outside include', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    writeFileSync(join(dir, '.tokenrails.json'), JSON.stringify({ tokens: 'design/tokens.json', include: ['src'], exclude: ['src/bad.css'] }))
    writeFileSync(join(dir, 'other.css'), '.x { color: #ff0000; }\n')
    const hook = (file: string) => run(dir, ['check', '--hook'], JSON.stringify({ tool_input: { file_path: join(dir, file) } }))
    expect(hook('src/bad.css').status).toBe(0)
    expect(hook('other.css').status).toBe(0)
    expect(hook('src/Button.tsx').status).toBe(2)
  })

  it('in a hook, checks a file named through a symlink to the project (macOS /var is /private/var)', () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'tokenrails-')))
    cpSync(fixture, dir, { recursive: true })
    const link = `${dir}-link`
    // A junction on Windows: a directory symlink there needs admin rights or Developer Mode. Elsewhere the type is ignored.
    symlinkSync(dir, link, 'junction')
    try {
      const r = run(dir, ['check', '--hook'], JSON.stringify({ tool_input: { file_path: join(link, 'src/bad.css') } }))
      expect(r.status).toBe(2)
      // and the other way round: the hook started in the link, the event naming the real path
      expect(run(link, ['check', '--hook'], JSON.stringify({ tool_input: { file_path: join(dir, 'src/bad.css') } })).status).toBe(2)
    } finally {
      rmSync(link)
    }
  })

  it('says where the token file should be when it is missing, without a stack trace', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    writeFileSync(join(dir, '.tokenrails.json'), JSON.stringify({ tokens: 'design/nope.json', include: ['src'] }))
    const r = run(dir, ['check'])
    expect(r.status).toBe(1)
    expect(r.stderr).toMatch(/^tokenrails: No token file at design\/nope\.json/)
    expect(r.stderr).not.toMatch(/\n\s+at /)
  })

  it('init adds the config, the skill and the hook, and is safe to run twice', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    run(dir, ['init'])
    run(dir, ['init'])
    expect(readFileSync(join(dir, '.claude/skills/tokenrails/SKILL.md'), 'utf8')).toContain('name: tokenrails')
    const settings = JSON.parse(readFileSync(join(dir, '.claude/settings.json'), 'utf8'))
    expect(settings.hooks.PostToolUse).toHaveLength(1)
    expect(settings.hooks.PostToolUse[0].hooks[0].command).toMatch(/^(npx )?tokenrails check --hook$/)
  })

  it('in a hook, tells the agent to settle values it chose and ask only about ones the person named, or with "decisions": "auto" never to ask', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    const event = JSON.stringify({ tool_input: { file_path: join(dir, 'src/bad.css') } })
    const ask = run(dir, ['check', '--hook'], event).stderr
    expect(ask).toContain('You chose these values, so settle them yourself now')
    expect(ask).toContain('Ask the person only about a value they asked for by name')
    run(dir, ['init', '--autopilot'])
    expect(JSON.parse(readFileSync(join(dir, '.tokenrails.json'), 'utf8')).decisions).toBe('auto')
    const auto = run(dir, ['check', '--hook'], event)
    expect(auto.status).toBe(2)
    expect(auto.stderr).toContain('Autopilot is on')
    expect(auto.stderr).not.toContain('ask them')
  })

  it('init lets the agent run the check without a permission prompt', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    run(dir, ['init'])
    run(dir, ['init'])
    const settings = JSON.parse(readFileSync(join(dir, '.claude/settings.json'), 'utf8'))
    expect(settings.permissions.allow).toEqual(['Bash(npx tokenrails:*)', 'Bash(tokenrails:*)', 'PowerShell(npx tokenrails:*)', 'PowerShell(tokenrails:*)'])
  })

  it('build compiles the token file to the css file, and the hook rebuilds it when the token file changes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    const config = JSON.parse(readFileSync(join(dir, '.tokenrails.json'), 'utf8'))
    expect(run(dir, ['build']).stderr).toContain('Name the compiled CSS file')
    writeFileSync(join(dir, '.tokenrails.json'), JSON.stringify({ ...config, css: 'src/tokens.css' }))
    const r = run(dir, ['build'])
    expect(r.status).toBe(0)
    const css = readFileSync(join(dir, 'src/tokens.css'), 'utf8')
    expect(css).toMatch(/^\/\* Compiled from design\/tokens\.json by tokenrails build\. Do not edit\. \*\/\n:root \{\n  --/)
    expect(css).toContain('--space-4: 16px;')
    // the compiled file is not checked, though it is full of raw values
    expect(run(dir, ['check', 'src/good.css']).status).toBe(0)
    expect(run(dir, ['check']).stdout).not.toContain('src/tokens.css')
    // the agent adds a token: the hook rebuilds the CSS
    const tokensPath = join(dir, 'design/tokens.json')
    writeFileSync(tokensPath, readFileSync(tokensPath, 'utf8').replace('"name": "space-4"', '"name": "space-4b"'))
    const hook = run(dir, ['check', '--hook'], JSON.stringify({ tool_input: { file_path: tokensPath } }))
    expect(hook.status).toBe(0)
    expect(readFileSync(join(dir, 'src/tokens.css'), 'utf8')).toContain('--space-4b: 16px;')
  })

  it('in a hook, tells the agent once per session that a shared component changes every page using it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(resolve('examples/large'), dir, { recursive: true })
    const session = `test-${Date.now()}`
    const edit = (file: string, session_id?: string) =>
      run(dir, ['check', '--hook'], JSON.stringify({ session_id, tool_input: { file_path: join(dir, file) } }))
    const first = edit('src/components/Modal/Modal.css', session)
    expect(first.status).toBe(2)
    expect(first.stderr).toContain('Modal is a shared component')
    expect(first.stderr).toContain('carry on and say so')
    expect(edit('src/components/Modal/Modal.tsx', session).status).toBe(0)
    expect(edit('src/components/Button/Button.css', session).stderr).toMatch(/Button is a shared component: \d+ file\(s\) use it \(src\/pages\//)
    // pages are not shared components
    expect(edit('src/pages/pages.css', session).status).toBe(0)
  })

  it('init in a shadcn/ui project reads its theme CSS, drafts its component guidelines and leaves its components unchecked', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(resolve('tests/scenarios/shadcn'), dir, { recursive: true })
    rmSync(join(dir, '.tokenrails.json'))
    rmSync(join(dir, 'design'), { recursive: true })
    rmSync(join(dir, 'src/Pricing.tsx'))
    rmSync(join(dir, 'src/pricing.css'))
    const r = run(dir, ['init'])
    expect(r.stdout).toContain('shadcn/ui')
    const config = JSON.parse(readFileSync(join(dir, '.tokenrails.json'), 'utf8'))
    expect(config).toMatchObject({ tokens: 'src/index.css', components: 'design/components.json', exclude: ['src/components/ui'] })
    expect(Object.keys(JSON.parse(readFileSync(join(dir, 'design/components.json'), 'utf8')))).toContain('Button')
    // shadcn's own components are not the app's code: a fresh project checks clean
    expect(run(dir, ['check']).status).toBe(0)
    writeFileSync(join(dir, 'src/Page.tsx'), 'export const Page = () => <div className="bg-white"><button>Go</button></div>\n')
    const page = run(dir, ['check'])
    expect(page.status).toBe(1)
    expect(page.stdout).toContain('use bg-background')
    expect(page.stdout).toContain('hand-written <button> where Button exists')
  })

  it('init --plugin adds only the config, since the plugin brings the skill and the hook', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(resolve('tests/fixtures/components'), dir, { recursive: true })
    rmSync(join(dir, '.tokenrails.json'), { force: true })
    run(dir, ['init', '--plugin'])
    expect(existsSync(join(dir, '.tokenrails.json'))).toBe(true)
    expect(existsSync(join(dir, '.claude'))).toBe(false)
  })

  it('init points the hook at npx when Tokenrails is installed in the project, even when run through npx', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    cpSync(fixture, dir, { recursive: true })
    const bin = join(dir, 'node_modules', '.bin')
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, 'tokenrails'), '#!/bin/sh\n', { mode: 0o755 })
    // npx puts the project's node_modules/.bin on PATH, which the hook will not have
    spawnSync('node', [cli, 'init'], { cwd: dir, env: { ...process.env, PATH: bin + delimiter + process.env.PATH } })
    const settings = JSON.parse(readFileSync(join(dir, '.claude/settings.json'), 'utf8'))
    expect(settings.hooks.PostToolUse[0].hooks[0].command).toBe('npx tokenrails check --hook')
  })

  it('checks components against their guidelines and says how to fix them', () => {
    const r = run(resolve('tests/fixtures/components'), ['check'])
    expect(r.status).toBe(1)
    expect(r.stdout).toContain('src/Pricing.tsx:6  component-variants  Button has no variant "danger"\n    use one of primary, secondary')
    expect(r.stdout).toContain('src/Pricing.tsx:7  component-reuse  hand-written <button> where Button exists\n    use <Button> from @/components/Button')
    expect(r.stdout).toContain("src/pricing.css:2  component-overrides  `.pricing .card` overrides Card's padding")
    expect(r.stdout).toContain('3 component(s) used off the guidelines')
    expect(r.stdout).not.toContain('value(s) off the system')
  })

  it('components lists the guidelines and the ones without a usage note', () => {
    const r = run(resolve('tests/fixtures/components'), ['components'])
    expect(r.stdout).toContain('2 components from design/components.json')
    expect(r.stdout).toContain('<Button>  Every action')
    expect(r.stdout).toContain('1 without a usage note: Card')
  })
})
