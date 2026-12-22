import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { diffComponents, diffTokens } from '../src/core/system-changes.js'

const cli = resolve('dist/cli.js')
const fixture = resolve('tests/fixtures/project')
const run = (cwd: string, args: string[], input?: string) => spawnSync('node', [cli, ...args], { cwd, input, encoding: 'utf8' })

beforeAll(() => {
  expect(existsSync(cli), 'run npm run build first').toBe(true)
})

/** The fixture project in a git repository with one commit. */
function repo(): { dir: string; git: (...a: string[]) => void } {
  const dir = mkdtempSync(join(tmpdir(), 'tokenrails-system-'))
  cpSync(fixture, dir, { recursive: true })
  const git = (...a: string[]) => void spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir })
  git('init', '-q')
  git('add', '-A')
  git('commit', '-qm', 'start')
  return { dir, git }
}

describe('system changes', () => {
  it('names tokens added, changed, re-noted and removed', () => {
    const before = [
      { name: 'brand', value: '#b3122e', usage: 'Brand red.' },
      { name: 'space-4', value: '16px', usage: 'Gaps.' },
      { name: 'old', value: '1px' },
    ]
    const after = [
      { name: 'brand', value: '#c0142f', usage: 'Brand red.' },
      { name: 'space-4', value: '16px', usage: 'Gaps between cards.' },
      { name: 'motion-fast', value: '160ms', usage: 'Hover.' },
      { name: 'ring', value: '2px' },
    ]
    expect(diffTokens(before, after)).toEqual([
      'token changed: --brand #b3122e → #c0142f',
      'token note changed: --space-4',
      'token added: --motion-fast 160ms (Hover.)',
      'token added: --ring 2px, with no usage note',
      'token removed: --old',
    ])
  })

  it('names component guidelines added, changed and removed, and what a change now exempts', () => {
    const before = { $schema: 'x', Button: { class: 'btn', replaces: ['button'] }, Seg: { class: 'seg' }, Old: {} }
    const after = {
      Button: { class: 'btn', replaces: ['button'] },
      Seg: { class: 'seg', files: ['src/Seg.tsx'], parts: ['button'] },
      Skeleton: { class: 'skeleton' },
    }
    expect(diffComponents(before, after)).toEqual([
      'component changed: Seg (files, parts): files now exempts src/Seg.tsx; parts now owns button',
      'component added: Skeleton',
      'component removed: Old',
    ])
  })

  it('before the agent finishes, shows the person once what it changed in the system', () => {
    const { dir } = repo()
    const session = `system-${Date.now()}`
    const stop = () => run(dir, ['check', '--stop'], JSON.stringify({ session_id: session }))
    // Nothing changed: nothing to say
    expect(stop().stdout).toBe('')
    expect(run(dir, ['add', 'motion-fast', '160ms', 'Hover and small state changes.']).status).toBe(0)
    const out = JSON.parse(stop().stdout)
    expect(out.decision).toBeUndefined()
    expect(out.systemMessage).toContain('token added: --motion-fast 160ms (Hover and small state changes.)')
    // The same change is not repeated at the next stop
    expect(stop().stdout).toBe('')
  })

  it('when files are still off the system, the agent is asked to list the system changes too', () => {
    const { dir } = repo()
    run(dir, ['add', 'motion-fast', '160ms', 'Hover.'])
    writeFileSync(join(dir, 'src/new.css'), '.x {\n  color: #123456;\n}\n')
    const out = JSON.parse(run(dir, ['check', '--stop'], JSON.stringify({ session_id: `system-off-${Date.now()}` })).stdout)
    expect(out.decision).toBe('block')
    expect(out.reason).toContain('src/new.css:2')
    expect(out.reason).toContain('token added: --motion-fast')
    expect(out.reason).toContain('Changed in the design system')
  })

  it('on a pull request, reports the system changes even when no stylesheet changed', () => {
    const { dir, git } = repo()
    const tokens = join(dir, 'design/tokens.json')
    writeFileSync(tokens, readFileSync(tokens, 'utf8').replace('"value": "#3b3fd8"', '"value": "#2f33b0"'))
    git('commit', '-qam', 'pr')
    const r = run(dir, ['check', '--changed', 'HEAD~1', '--format', 'github'])
    expect(r.stdout).toContain('this change touches the design system itself')
    expect(r.stdout).toMatch(/token changed: --\S+ #3b3fd8 → #2f33b0/)
    expect(r.stdout).toContain('::notice title=Tokenrails: design system changed::')
    expect(r.status).toBe(0)
  })
})
