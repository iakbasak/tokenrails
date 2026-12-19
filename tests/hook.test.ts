import { describe, expect, it } from 'vitest'
import { editedFiles, isCodex } from '../src/core/hook.js'

describe('hook events', () => {
  it('takes the file from a Claude Code edit', () => {
    expect(editedFiles({ tool_name: 'Edit', tool_input: { file_path: '/p/src/a.css' } })).toEqual(['/p/src/a.css'])
  })

  it('takes every added, updated or moved file from a Codex patch, and leaves out deleted ones', () => {
    const command = [
      '*** Begin Patch',
      '*** Add File: src/pages/New.tsx',
      '+export const New = () => null',
      '*** Update File: src/old.css',
      '*** Move to: src/renamed.css',
      '@@',
      '*** Delete File: src/gone.css',
      '*** Update File: src/app.css',
      '*** End Patch',
    ].join('\n')
    expect(editedFiles({ tool_name: 'apply_patch', tool_input: { command } })).toEqual(['src/pages/New.tsx', 'src/renamed.css', 'src/app.css'])
    // apply_patch can also come as its argv
    expect(editedFiles({ tool_name: 'apply_patch', tool_input: { command: ['apply_patch', command] } })).toHaveLength(3)
  })

  it('finds nothing in an event without an edit', () => {
    expect(editedFiles({})).toEqual([])
    expect(editedFiles({ tool_name: 'Bash', tool_input: { command: 'ls' } })).toEqual([])
  })

  it('tells a Codex event from a Claude Code one', () => {
    expect(isCodex({ tool_name: 'apply_patch' })).toBe(true)
    expect(isCodex({ tool_name: 'Write', turn_id: 't1' })).toBe(true)
    expect(isCodex({ tool_name: 'Write', tool_input: { file_path: 'a.css' } })).toBe(false)
  })
})
