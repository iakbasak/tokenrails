// Tokenrails plugin hook: after Claude edits a file, check it against the project's design system.
// Exit code 2 sends the findings back to Claude, which fixes them in the same turn.
// With --stop (the Stop hook), check the files changed before Claude finishes, and send it back once if any is off.
//
// It does nothing in a project without .tokenrails.json, and nothing when the project's own
// .claude/settings.json already runs the same check (added by `tokenrails init`).
// It runs the project's own Tokenrails when it is installed, and otherwise the release pinned below
// through npx (downloaded from npm once, then cached).
//
// Node, not a shell script: Claude Code runs it the same way on macOS, Linux and Windows, with or without Git Bash.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const PINNED = 'tokenrails@0.12.0'

const project = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const has = (...path) => existsSync(join(project, ...path))
if (!has('.tokenrails.json')) process.exit(0)
const settings = join(project, '.claude', 'settings.json')
const mode = process.argv.includes('--stop') ? '--stop' : '--hook'
if (existsSync(settings) && readFileSync(settings, 'utf8').includes(`tokenrails check ${mode}`)) process.exit(0)

// The event Claude Code sent, passed on as it came
const event = readFileSync(0)
const io = { cwd: project, input: event, stdio: ['pipe', 'inherit', 'inherit'] }
const local = join(project, 'node_modules', 'tokenrails', 'dist', 'cli.js')
const run = existsSync(local)
  ? spawnSync(process.execPath, [local, 'check', mode], io)
  : // npx is a .cmd file on Windows, which only a shell can start
    spawnSync('npx', ['--yes', PINNED, 'check', mode], { ...io, shell: process.platform === 'win32' })
process.exit(run.status ?? 0)
