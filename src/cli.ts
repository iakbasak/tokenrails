#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, extname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkFile, format, isSourceFile, loadTokens, sourceFiles, usesStyleX } from './core/check.js'
import { codexFeedback, editedFiles, isCodex, type HookEvent } from './core/hook.js'
import { brief } from './core/brief.js'
import { addToken, rawColours } from './core/add.js'
import { writeCss } from './core/build.js'
import { hasNoValue } from './core/dtcg.js'
import { draft } from './core/draft.js'
import { detectShadcn, draftShadcnComponents } from './core/shadcn.js'
import { COMPONENTS_FILE, loadComponents, type Component } from './core/components.js'
import { CONFIG_FILE, defaults, loadConfig, type Config } from './core/config.js'
import { githubAnnotations, sarif } from './core/report.js'
import { lookAlikes } from './core/suggest.js'
import { systemChanges } from './core/system-changes.js'
import { missingUsage } from './rules/index.js'
import type { Finding } from './core/types.js'

const TAILWIND_CONFIGS = ['tailwind.config.js', 'tailwind.config.cjs', 'tailwind.config.mjs', 'tailwind.config.ts']

const HELP = `tokenrails: keep AI agents on your design system

  tokenrails init           Set up this project: config, Claude Code skill and hook
  tokenrails init --plugin  Set up the config only, for the Claude Code plugin (which brings the skill and hook)
  tokenrails init --codex   Set up this project for Codex: config, skill in .agents/skills and hook in .codex/hooks.json
  tokenrails init --autopilot  Also let the agent settle values the system lacks without asking ("decisions": "auto")
  tokenrails check [files]  Check stylesheets and components against your tokens (all of them by default)
  tokenrails add <name> <value> "<usage>"  Add a token the system lacks to the token file, with its usage note
  tokenrails brief          The whole design system in one short read, for the agent: tokens, components, usage notes
  tokenrails draft          No token file yet? Draft one from the values your stylesheets already use
  tokenrails build          Compile the token file to the CSS file "css" names in .tokenrails.json
  tokenrails tokens         List your tokens and any without a usage note
  tokenrails components     List your component guidelines and any without a usage note

Options
  --hook             Read a Claude Code or Codex hook event on stdin and check only the edited files
  --stop             Read a Stop event: if a file the agent wrote this session is still off the system, send it back once
  --changed <ref>    Check only the files changed since a git ref (a pull request's base)
  --format github    Also print each finding as a GitHub Actions annotation, on its line of the diff
  --sarif <file>     Also write the findings as SARIF, for GitHub code scanning
  --version          Print the version
`

const cwd = process.cwd()
// Compare real paths: on macOS the event can name /var/… while the working directory is /private/var/…,
// and on Windows one can use a short 8.3 name (RUNNER~1) where the other has the long one. Only the native
// realpath expands those.
const real = (p: string) => {
  try {
    return realpathSync.native(p)
  } catch {
    return p
  }
}
const [cmd = 'help', ...args] = process.argv.slice(2)

async function stdin(): Promise<string> {
  let data = ''
  for await (const chunk of process.stdin) data += chunk
  return data
}

/**
 * The lines of a file that changed since a commit (`HEAD` by default): what the agent, or the pull request, wrote. In a
 * project that is already off the system, a one-line edit should get back the findings on that line, not every old one
 * in the file. Undefined when every line counts: the file is new to git, or the project isn't a git repository.
 */
function changedLines(file: string, ref = 'HEAD'): Set<number> | undefined {
  const dir = dirname(file)
  const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '--', file], { cwd: dir, encoding: 'utf8' })
  if (tracked.status !== 0) return undefined
  const diff = spawnSync('git', ['diff', '-U0', '--no-color', '--no-ext-diff', ref, '--', file], { cwd: dir, encoding: 'utf8' })
  if (diff.status !== 0) return undefined
  const lines = new Set<number>()
  for (const m of diff.stdout.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
    const start = Number(m[1])
    const count = m[2] === undefined ? 1 : Number(m[2])
    for (let i = 0; i < count; i++) lines.add(start + i)
  }
  return lines
}

/** Only the findings on lines that changed (and those about the whole file), when the file has a history to compare with. */
function onChangedLines(file: string, findings: Finding[], ref?: string): Finding[] {
  const lines = changedLines(file, ref)
  return lines ? findings.filter((f) => !f.line || lines.has(f.line)) : findings
}

async function check() {
  const config = loadConfig(cwd)
  const tokens = loadTokens(cwd, config)
  const components = loadComponents(cwd, config.components)
  // Options that take a value: --changed <ref>, --format <name>, --sarif <file>
  const valued = ['--changed', '--format', '--sarif']
  const option = (name: string) => {
    const i = args.indexOf(name)
    return i >= 0 ? args[i + 1] : undefined
  }
  let files = args.filter((a, i) => !a.startsWith('--') && !valued.includes(args[i - 1])).map((f) => resolve(cwd, f))
  const sarifFile = option('--sarif')
  const changed = option('--changed')
  if (changed) {
    const diff = spawnSync('git', ['diff', '--name-only', '--relative', '--diff-filter=d', changed, '--'], { cwd, encoding: 'utf8' })
    if (diff.status !== 0) {
      console.error(`tokenrails: could not list the files changed since ${changed}: ${diff.stderr.trim()}`)
      process.exit(2)
    }
    // --relative: only files in this project, named from it (the repository root can be above it)
    files = diff.stdout
      .split('\n')
      .filter(Boolean)
      .map((f) => resolve(cwd, f))
      .filter((f) => existsSync(f) && isSourceFile(cwd, config, f))
    // Tokens and guidelines it added, changed or removed: a person should see these on the pull request
    const system = systemChanges(cwd, config, changed)
    if (system.length) {
      console.log(`tokenrails: this change touches the design system itself:\n${system.map((l) => `- ${l}`).join('\n')}\n`)
      if (option('--format') === 'github') console.log(`::notice title=Tokenrails: design system changed::${system.join('%0A')}`)
    }
    if (!files.length) {
      if (sarifFile) writeFileSync(resolve(cwd, sarifFile), sarif([], cwd, packageVersion()))
      return console.log(`tokenrails: no stylesheet or component changed since ${changed}.`)
    }
  }
  // A Stop event: the agent wants to end its turn. If a file it wrote this session is still off the system, send it
  // back to work once ({"decision":"block"} continues the turn in Codex and Claude Code). stop_hook_active says it
  // already went back once, so it may end and report what's left.
  if (args.includes('--stop')) {
    const event = JSON.parse((await stdin()) || '{}') as HookEvent & { stop_hook_active?: boolean }
    if (event.stop_hook_active) return
    // The files the hook saw it write, and, in a git project, every stylesheet or component changed since the last
    // commit: an agent that writes with a shell command (`cat >> app.css`) passes no Edit hook
    const git = spawnSync('git', ['status', '--porcelain', '-uall', '--', '.'], { cwd, encoding: 'utf8' })
    const changed =
      git.status === 0
        ? git.stdout
            .split('\n')
            .filter(Boolean)
            .map((l) => resolve(cwd, l.slice(3).split(' -> ').pop()!))
        : []
    const recorded = seen(event.session_id)
      .filter((n) => n.startsWith('file:'))
      .map((n) => n.slice(5))
    const written = [...new Set([...recorded, ...changed])].filter((p) => existsSync(p) && isSourceFile(real(cwd), config, real(p)))
    const left = written.flatMap((f) => onChangedLines(f, checkFile(f, readFileSync(f, 'utf8'), tokens, config, components)))
    // Tokens and guidelines changed since the last commit. An agent can quiet a finding by changing the system (a
    // new token, a component that now exempts its file), so the person sees each change once
    const system = systemChanges(cwd, config, 'HEAD')
    const systemNote = system.length ? `tokenrails: the design system changed since the last commit:\n${system.map((l) => `- ${l}`).join('\n')}` : ''
    if (!left.length) {
      if (systemNote && firstTime(event.session_id, `system:${system.join('|')}`)) console.log(JSON.stringify({ systemMessage: systemNote }))
      return
    }
    const reason =
      `tokenrails: before you finish, ${left.length} line(s) in files you changed are still off the design system:\n` +
      left.map((f) => format(f, cwd)).join('\n') +
      `\n\nFix them now: the suggested token, or an existing one whose usage note fits. Where the system has no token for one, add it with npx tokenrails add <name> <value> "<usage note>", use it, and list it in your final message. Then finish.` +
      (systemNote ? `\n\n${systemNote}\nList these under "Changed in the design system" in your final message.` : '')
    console.log(JSON.stringify({ decision: 'block', reason }))
    return
  }
  const hook = args.includes('--hook')
  let shared = ''
  let codex = false
  // Findings go back to the agent the way its tool reads them: see codexFeedback
  const tell = (text: string): never => {
    if (codex) {
      console.log(codexFeedback(text))
      process.exit(0)
    }
    process.stderr.write(text + '\n')
    process.exit(2)
  }
  if (hook) {
    // A PostToolUse event: check only the files the agent just wrote, if a full check would read them too.
    // Claude Code names the file; Codex sends the patch it applied, whose headers name every file it touched.
    const event = JSON.parse((await stdin()) || '{}') as HookEvent
    codex = isCodex(event)
    const paths = editedFiles(event).map((p) => resolve(event.cwd ?? cwd, p))
    // The agent changed the token file: rebuild the compiled CSS, so it doesn't edit that by hand
    if (config.css && paths.some((p) => real(p) === real(join(cwd, config.tokens)))) writeCss(cwd, config, tokens)
    files = paths.filter((p) => existsSync(p) && isSourceFile(real(cwd), config, real(p)))
    if (!files.length) return
    // Remembered for the stop check (--stop), which looks at every file the agent wrote this session
    for (const path of files) firstTime(event.session_id, `file:${path}`)
    // The agent edited a shared component's own file: every page that uses it changes too
    for (const path of files) {
      const owner = components.find((c) => c.files.some((f) => real(f) === real(path)))
      if (owner && firstTime(event.session_id, owner.name)) shared = [shared, sharedNotice(owner, config, components)].filter(Boolean).join('\n')
    }
  }
  const whole = files.length === 0
  if (whole) files = sourceFiles(cwd, config)
  // A full check reports everything. The edit hook and a pull request (--changed) report what was written: the lines
  // that changed, so old findings in a file the agent touched don't come back with every edit
  const only = hook ? 'HEAD' : changed
  const findings = files.flatMap((f) => {
    const all = checkFile(f, readFileSync(f, 'utf8'), tokens, config, components)
    return only && !whole ? onChangedLines(f, all, only) : all
  })
  // Written even when there are no findings, so code scanning sees the earlier ones fixed
  if (sarifFile) writeFileSync(resolve(cwd, sarifFile), sarif(findings, cwd, packageVersion()))
  if (!findings.length && shared) tell(shared)
  // No tokens: every value is off the system and none gets a suggestion, which looks like a project with no answer
  const empty = tokens.tokens.length ? '' : `Warning: ${noTokens(config)}`
  // What the check could not see, so that silence about it isn't read as approval
  const stylex = hook ? 0 : files.filter((f) => usesStyleX(f, readFileSync(f, 'utf8'))).length
  const unread = stylex
    ? `Not checked: the StyleX styles (stylex.create, xstyle) in ${stylex === 1 ? '1 file' : `${stylex} files`}. tokenrails doesn't read StyleX yet, so values off the system there are not reported.`
    : ''
  if (!findings.length) {
    if (empty && !hook) console.log(empty)
    else if (unread)
      console.log(`tokenrails: nothing off the system in what it reads of ${files.length === 1 ? '1 file' : `${files.length} files`}.\n${unread}`)
    else if (!hook) console.log(`tokenrails: ${files.length === 1 ? '1 file uses' : `${files.length} files use`} design-system tokens only.`)
    return
  }
  const report = findings.map((f) => format(f, cwd)).join('\n')
  const values = findings.filter((f) => !f.rule.startsWith('component-')).length
  const uses = findings.length - values
  let advice = '\n'
  if (values) advice += `\n${values} value(s) off the system. Use the suggested token, or an existing one whose usage note fits.`
  if (uses)
    advice += `\n${uses} component(s) used off the guidelines. Use the component the system has, as its guideline says; to change one, update ${config.components ?? COMPONENTS_FILE} first.`
  // What to do when the person asked for exactly this value, and the system has no token for it
  advice +=
    config.decisions === 'auto'
      ? '\nAutopilot is on ("decisions": "auto" in .tokenrails.json): do not ask. Use the suggested token, component or variant when its usage note fits; otherwise add what is missing to the system first (a token with a usage note, or a variant or component with its guideline) and use that. List every such decision in your final message.'
      : '\nYou chose these values, so settle them yourself now. Where the system has no token for one (the note under it says so), add one: npx tokenrails add <name> <value> "<usage note>", use it, and list what you added at the end. Ask the person only about a value they asked for by name ("make it 180ms") that the system has nothing for.'
  // Exit code 2 sends stderr back to the agent, which fixes it in the same turn
  if (hook) {
    // Codex read exit 2 as "the edit was rejected" and stopped: say the edit is in the file and what to do now
    const lead = 'tokenrails: your edit was saved, but these lines in it are off the design system. Fix them now, in this turn:\n'
    tell((shared ? shared + '\n\n' : '') + lead + report + advice + (empty && `\n\n${empty}`))
  }
  if (option('--format') === 'github') console.log(githubAnnotations(findings, cwd))
  console.log(report + advice + (empty && `\n\n${empty}`) + (unread && `\n\n${unread}`))
  process.exit(1)
}

/** Whether this session hasn't been told about this component yet: one notice per component per session, not one per edit. */
const stateFile = (session: string) => join(tmpdir(), `tokenrails-${session.replace(/[^\w-]/g, '')}.json`)

/** What this session has already noted: shared components it was told about, and files it wrote (`file:<path>`). */
function seen(session: string | undefined): string[] {
  if (!session) return []
  const file = stateFile(session)
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
}

function firstTime(session: string | undefined, name: string): boolean {
  if (!session) return true
  const before = seen(session)
  if (before.includes(name)) return false
  writeFileSync(stateFile(session), JSON.stringify([...before, name]))
  return true
}

/** What changing a shared component means: the files that use it, and what to do instead unless the person asked for it. */
function sharedNotice(c: Component, config: Config, components: Component[]): string {
  const use = c.class ? new RegExp(`\\b${c.class}\\b`) : new RegExp(`<${c.name}[\\s>/]`)
  const own = new Set(components.flatMap((x) => x.files))
  const users = sourceFiles(cwd, config).filter((f) => !own.has(f) && use.test(readFileSync(f, 'utf8')))
  const list = users.slice(0, 5).map((f) => relative(cwd, f).replaceAll('\\', '/'))
  const where = users.length ? `${users.length} file(s) use it (${list.join(', ')}${users.length > 5 ? ', …' : ''})` : 'every page that uses it'
  const instead = 'add a variant (a new value under props or modifiers in the guidelines, built inside the component) or build on it from outside'
  return config.decisions === 'auto'
    ? `${c.name} is a shared component: ${where} changes with it. Autopilot: unless the person asked to change ${c.name} itself, undo this and ${instead}; list the decision in your final message.`
    : `${c.name} is a shared component: ${where} changes with it. If the person asked to change ${c.name} itself, carry on and say so in your reply. Otherwise undo this and ${instead}.`
}

function briefCmd() {
  const config = loadConfig(cwd)
  const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined)
  console.log(brief(loadTokens(cwd, config), loadComponents(cwd, config.components), config, read))
}

function build() {
  const config = loadConfig(cwd)
  console.log(`Wrote ${writeCss(cwd, config, loadTokens(cwd, config))} from ${config.tokens}.`)
}

function addCmd() {
  const config = loadConfig(cwd)
  const [name, value, usage = ''] = args
  if (!name || !value) {
    console.error('Usage: tokenrails add <name> <value> "<usage note>", e.g. tokenrails add motion-fast 180ms "Hover and small state changes."')
    process.exit(2)
  }
  const path = join(cwd, config.tokens)
  // A token file that comes with a package: the next install would drop the token, and nobody else would have it.
  // A workspace package is only linked there, so look at where the file really is.
  if (existsSync(path) && real(path).split(/[\\/]/).includes('node_modules')) {
    console.error(
      `tokenrails: ${config.tokens} belongs to an installed package, so a token added there is lost on the next install. Nothing was written. Copy the file into your project (such as design/tokens${extname(path)}), point "tokens" in ${CONFIG_FILE} at the copy, and add the token again.`,
    )
    process.exit(2)
  }
  const raw = rawColours(name.replace(/^--/, ''), value, loadTokens(cwd, config))
  if (raw) {
    console.error(`tokenrails: ${raw}`)
    process.exit(2)
  }
  const out = addToken(path, readFileSync(path, 'utf8'), name, value, usage)
  if ('error' in out) {
    console.error(`tokenrails: ${out.error}`)
    process.exit(2)
  }
  writeFileSync(path, out.content)
  const set = loadTokens(cwd, config)
  const added = set.tokens.find((t) => t.name === name.replace(/^--/, ''))
  if (config.css) writeCss(cwd, config, set)
  // A JSON token file reaches the page through a compiled stylesheet: without "css", tokenrails can't rebuild it
  else if (config.tokens.endsWith('.json'))
    console.log(`Rebuild the stylesheet compiled from ${config.tokens}, or set "css" in ${CONFIG_FILE} to its path and tokenrails rebuilds it on every change.`)
  console.log(
    `Added ${added?.name ?? name} (${value}) to ${config.tokens}${config.css ? ` and rebuilt ${config.css}` : ''}. Use it as the brief shows its family.`,
  )
}

const noTokens = (config: Config) =>
  `no tokens found in ${config.tokens}, so values can't be matched to your system. Check that "tokens" in ${CONFIG_FILE} points at the file that defines them (--name: value; in CSS, or tokens.json).`

function tokensCmd() {
  const config = loadConfig(cwd)
  const set = loadTokens(cwd, config)
  console.log(`${set.tokens.length} tokens from ${set.source}`)
  if (!set.tokens.length) return console.log(`Warning: ${noTokens(config)}`)
  const missing = missingUsage(set)
  if (missing.length)
    console.log(`${missing.length} without a usage note:\n` + missing.map((m) => `  ${m.message.replace(/ has no usage note$/, '')}`).join('\n'))
  const broken = set.tokens.filter(hasNoValue)
  if (broken.length)
    console.log(
      `${broken.length} without a value tokenrails can read (a reference to a token that isn't there, or in a circle):\n` +
        broken.map((t) => `  --${t.name} ${t.value}`).join('\n'),
    )
  const alike = lookAlikes(set)
  if (alike.length)
    console.log(
      `${alike.length} pair(s) of colours that look the same; keep one, or say in the usage notes when to use which:\n` +
        alike.map(([a, b]) => `  ${a.name} ${a.value}  ~  ${b.name} ${b.value}`).join('\n'),
    )
}

function componentsCmd() {
  const config = loadConfig(cwd)
  const path = config.components ?? COMPONENTS_FILE
  const list = loadComponents(cwd, config.components)
  if (!list.length) return console.log(`No component guidelines yet. Add ${path} to have components checked.`)
  console.log(`${list.length} components from ${path}`)
  for (const c of list) console.log(`  ${c.class ? `.${c.class}` : `<${c.name}>`}  ${c.usage ?? '(no usage note)'}`)
  const missing = list.filter((c) => !c.usage)
  if (missing.length) console.log(`${missing.length} without a usage note: ${missing.map((c) => c.name).join(', ')}`)
}

function init() {
  const shadcn = existsSync(join(cwd, CONFIG_FILE)) ? undefined : detectShadcn(cwd)
  if (shadcn) {
    // A shadcn/ui project: its theme CSS is the token file, and its components are drafted as guidelines
    const config = { ...defaults, tokens: shadcn.css, components: COMPONENTS_FILE, include: shadcn.include, exclude: [shadcn.ui] }
    writeFileSync(join(cwd, CONFIG_FILE), JSON.stringify(config, null, 2) + '\n')
    console.log(`Created ${CONFIG_FILE} for shadcn/ui: tokens from ${shadcn.css}; ${shadcn.ui} is shadcn's own code and isn't checked.`)
    if (!existsSync(join(cwd, COMPONENTS_FILE))) {
      const guidelines = draftShadcnComponents(cwd, shadcn)
      const count = Object.keys(guidelines).filter((k) => !k.startsWith('$')).length
      if (count) {
        mkdirSync(dirname(join(cwd, COMPONENTS_FILE)), { recursive: true })
        writeFileSync(join(cwd, COMPONENTS_FILE), JSON.stringify(guidelines, null, 2) + '\n')
        console.log(`Drafted ${COMPONENTS_FILE} from ${count} shadcn/ui component(s), with their variants. Rewrite each usage as when to use it here.`)
      }
    }
  }
  if (!existsSync(join(cwd, CONFIG_FILE))) {
    // A Tailwind v3 project already has its tokens in tailwind.config.js
    const tailwind = existsSync(join(cwd, defaults.tokens)) ? undefined : TAILWIND_CONFIGS.find((f) => existsSync(join(cwd, f)))
    writeFileSync(join(cwd, CONFIG_FILE), JSON.stringify({ ...defaults, tokens: tailwind ?? defaults.tokens }, null, 2) + '\n')
    console.log(
      `Created ${CONFIG_FILE}. ${tailwind ? `Tokens are read from ${tailwind}.` : 'Point "tokens" at your token file, or run npx tokenrails draft to draft one from your stylesheets.'}`,
    )
  }
  // --autopilot: the agent settles values the system lacks on its own, and lists what it decided
  if (args.includes('--autopilot')) {
    const path = join(cwd, CONFIG_FILE)
    writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), decisions: 'auto' }, null, 2) + '\n')
    console.log('Autopilot on: the agent uses the nearest token or adds one without asking, and lists what it decided.')
  }
  if (args.includes('--plugin')) return console.log('The Tokenrails plugin for Claude Code brings the skill and the hook.')
  const codex = args.includes('--codex')
  // Codex reads the same SKILL.md, from .agents/skills
  const skillSrc = join(dirname(fileURLToPath(import.meta.url)), '..', 'plugins', 'tokenrails', 'skills', 'tokenrails', 'SKILL.md')
  const skillDir = join(cwd, codex ? '.agents' : '.claude', 'skills', 'tokenrails')
  mkdirSync(skillDir, { recursive: true })
  writeFileSync(join(skillDir, 'SKILL.md'), readFileSync(skillSrc, 'utf8'))
  console.log(`Added the skill to ${relative(cwd, skillDir).replaceAll('\\', '/')}.`)

  const settingsPath = join(cwd, '.claude', 'settings.json')
  const settings = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) : {}
  // A project install runs through npx, which finds it in node_modules. A linked or global install runs directly.
  // npm and npx put node_modules/.bin on PATH while init runs, but the hook does not get it, so look past them.
  const local = existsSync(join(cwd, 'node_modules', '.bin', 'tokenrails'))
  const PATH = (process.env.PATH ?? '')
    .split(delimiter)
    .filter((p) => !p.includes(join('node_modules', '.bin')))
    .join(delimiter)
  const global =
    !local && spawnSync('tokenrails', ['help'], { stdio: 'ignore', shell: process.platform === 'win32', env: { ...process.env, PATH } }).status === 0
  const command = `${global ? 'tokenrails' : 'npx tokenrails'} check --hook`
  if (codex) {
    agentsNote()
    return codexHook(command)
  }
  const hook = { matcher: 'Edit|MultiEdit|Write', hooks: [{ type: 'command', command }] }
  settings.hooks ??= {}
  settings.hooks.PostToolUse ??= []
  if (!JSON.stringify(settings.hooks.PostToolUse).includes('tokenrails')) settings.hooks.PostToolUse.push(hook)
  // Before the agent finishes, the files it changed are checked once more, also ones it wrote with a shell command
  settings.hooks.Stop ??= []
  if (!JSON.stringify(settings.hooks.Stop).includes('tokenrails'))
    settings.hooks.Stop.push({ hooks: [{ type: 'command', command: command.replace('--hook', '--stop') }] })
  // Let the agent run the check without a permission prompt: a denied call costs it a turn and leaves the work unchecked
  settings.permissions ??= {}
  settings.permissions.allow ??= []
  // Claude Code runs commands through PowerShell on Windows, so allow them there too
  for (const rule of ['Bash(npx tokenrails:*)', 'Bash(tokenrails:*)', 'PowerShell(npx tokenrails:*)', 'PowerShell(tokenrails:*)'])
    if (!settings.permissions.allow.includes(rule)) settings.permissions.allow.push(rule)
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + '\n')
  console.log(`Added a Claude Code hook (${command}): every stylesheet and component edit is checked, and the agent fixes what it finds.`)
}

/**
 * The same check as a Codex hook, in .codex/hooks.json: after every apply_patch, the files it wrote are checked and
 * findings go back to the agent (exit code 2). Codex runs a project's hooks once the project is trusted and the hook
 * reviewed with /hooks, so say so.
 */
function codexHook(command: string) {
  const path = join(cwd, '.codex', 'hooks.json')
  const file = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
  file.hooks ??= {}
  file.hooks.PostToolUse ??= []
  if (!JSON.stringify(file.hooks.PostToolUse).includes('tokenrails'))
    file.hooks.PostToolUse.push({
      matcher: 'apply_patch|Edit|Write',
      hooks: [{ type: 'command', command, timeout: 120, statusMessage: 'Tokenrails: checking against the design system' }],
    })
  // Codex saw the findings and still ended its turn with them unfixed: check once more before it finishes
  file.hooks.Stop ??= []
  if (!JSON.stringify(file.hooks.Stop).includes('tokenrails'))
    file.hooks.Stop.push({
      hooks: [{ type: 'command', command: command.replace('--hook', '--stop'), timeout: 120, statusMessage: 'Tokenrails: last check before finishing' }],
    })
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(file, null, 2) + '\n')
  console.log(`Added a Codex hook (${command}) to .codex/hooks.json: every stylesheet and component edit is checked, the agent fixes what it finds, and before it finishes the files it wrote are checked once more.
Codex runs it once you trust this project and approve the hooks: start codex here and run /hooks.`)
}

/**
 * Codex doesn't open a skill on its own for every UI task: in the trial it styled a page without reading the system.
 * AGENTS.md is read every session, so point it to the skill and to brief there.
 */
function agentsNote() {
  const path = join(cwd, 'AGENTS.md')
  const text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const heading = '## Design system (Tokenrails)'
  const note = `${heading}

Before you write or change any UI, styles or components, run \`npx tokenrails brief\` and follow .agents/skills/tokenrails/SKILL.md: use the tokens and components it lists first; where the task needs something the system lacks (a state, an animation), add it with \`npx tokenrails add\`, go on without asking, and list what you added at the end. A hook checks every edit; when it reports lines, your edit is already in the file: fix those lines in the same turn.
`
  // An earlier note is replaced, so running init again brings it up to date
  const at = text.indexOf(heading)
  if (at >= 0) {
    const end = text.indexOf('\n## ', at + heading.length)
    const updated = text.slice(0, at) + note + (end >= 0 ? '\n' + text.slice(end + 1) : '')
    if (updated !== text) writeFileSync(path, updated)
    return
  }
  if (text.includes('tokenrails')) return
  writeFileSync(path, text ? text.replace(/\n*$/, '\n\n') + note : note)
  console.log('Added a Tokenrails note to AGENTS.md, so Codex reads the system before UI work.')
}

function draftTokens() {
  const config = loadConfig(cwd)
  const files = sourceFiles(cwd, config)
    .filter((f) => /\.s?css$/.test(f))
    .map((f) => ({ path: relative(cwd, f).replaceAll('\\', '/'), css: readFileSync(f, 'utf8') }))
  if (!files.length) return console.error(`tokenrails: no stylesheets in ${config.include.join(', ')} to draft tokens from.`)
  const min = args.includes('--min') ? Number(args[args.indexOf('--min') + 1]) || 2 : 2
  const result = draft(files, min)
  // Never overwrite a token file: next to it, or at the configured path when there is none yet
  const target =
    existsSync(join(cwd, config.tokens)) || !config.tokens.endsWith('.json') ? posix.join(dirname(config.tokens), 'tokens.draft.json') : config.tokens
  mkdirSync(dirname(join(cwd, target)), { recursive: true })
  writeFileSync(join(cwd, target), JSON.stringify(result.tokens, null, 2) + '\n')
  const families = Object.entries(result.counts).map(([group, n]) => `${n} ${group}`)
  console.log(`Drafted ${target} from ${files.length} stylesheet(s): ${families.join(', ') || 'no repeated values'}.`)
  if (result.kept.length)
    console.log(
      `Kept ${result.kept.length} custom propert${result.kept.length === 1 ? 'y' : 'ies'} your stylesheets define, by name (${result.kept.slice(0, 4).join(', ')}${result.kept.length > 4 ? ', …' : ''}).`,
    )
  if (result.oneOffs)
    console.log(
      `Left out ${result.oneOffs} value(s) used fewer than ${min} times: one-offs, which a check will ask to replace with a token (--min 1 keeps them).`,
    )
  // The draft is JSON: without a compiled stylesheet, the var(--…) a check suggests names nothing on the page
  const wire = config.css
    ? `Run npx tokenrails build to write ${config.css}, and import it in your app.`
    : `Set "css" in ${CONFIG_FILE} to a new stylesheet, such as "${config.include[0] ?? 'src'}/tokens.css", run npx tokenrails build to write it, and import it in your app.
     Until then the var(--…) names a check suggests do nothing on the page.`
  console.log(`
Next:
  1. Rename each token for its role (color-3b3fd8 → accent) and rewrite its "Draft:" note as when to use it.
     Agents choose tokens by these notes. Claude can do it: "Rewrite the Draft notes in ${target} from how the tokens are used."
  2. ${wire}
  3. ${target === config.tokens ? 'Run' : `Point "tokens" in ${CONFIG_FILE} at it (or merge it into ${config.tokens}), then run`} npx tokenrails check to see what to replace.`)
}

const packageVersion = (): string => JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version
const version = () => console.log(packageVersion())
const commands: Record<string, () => unknown> = {
  draft: draftTokens,
  add: addCmd,
  check,
  build,
  brief: briefCmd,
  tokens: tokensCmd,
  components: componentsCmd,
  init,
  help: () => console.log(HELP),
  '--version': version,
  '-v': version,
}
try {
  await (commands[cmd] ?? commands.help)()
} catch (e) {
  // A message for the person, not a stack trace
  console.error(`tokenrails: ${e instanceof Error ? e.message : String(e)}`)
  process.exit(1)
}
