/** What a PostToolUse event says about the edit: Claude Code's Edit or Write, or Codex's apply_patch. */
export interface HookEvent {
  session_id?: string
  cwd?: string
  tool_name?: string
  tool_input?: { file_path?: string; command?: string | string[] }
  /** Codex sends it, Claude Code doesn't */
  turn_id?: string
}

/**
 * How to hand findings to the agent. Claude Code: stderr and exit code 2, which it reads as feedback on a saved edit.
 * Codex turns exit code 2 into a failed tool call, and in real runs the agent took its edit for rejected and ended
 * the turn; so for Codex, exit 0 and JSON on stdout whose additionalContext reaches the model as a note, while the
 * edit stays a success.
 */
export function isCodex(event: HookEvent): boolean {
  return event.turn_id !== undefined || event.tool_name === 'apply_patch'
}

export function codexFeedback(text: string): string {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: text } })
}

/**
 * The files an edit wrote. Claude Code gives `tool_input.file_path`. Codex gives the patch in `tool_input.command`
 * (a string, or the argv of `apply_patch`), with a header for each file: `*** Add File: path`, `*** Update File: path`
 * and, for a rename, `*** Move to: path`. A deleted file has nothing left to check.
 */
export function editedFiles(event: HookEvent): string[] {
  if (event.tool_input?.file_path) return [event.tool_input.file_path]
  const command = event.tool_input?.command
  const patch = Array.isArray(command) ? command.join('\n') : (command ?? '')
  const out: string[] = []
  for (const m of patch.matchAll(/^\*\*\* (Add File|Update File|Move to): (.+?)\s*$/gm)) {
    // An update that moves the file is checked at its new path only
    if (m[1] === 'Move to' && out.length) out[out.length - 1] = m[2]
    else out.push(m[2])
  }
  return out
}
