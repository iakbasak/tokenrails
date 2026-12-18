import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isSourceFile } from '../src/core/check.js'

const cwd = join('/', 'p')
const config = { tokens: 'design/tokens.json', include: ['src'], exclude: [] as string[], runtime: [], off: [] }

describe('paths in the config', () => {
  it('match however they are written: ./src/x.css, src\\x.css or src/x.css', () => {
    for (const written of ['src/styles/tokens.css', './src/styles/tokens.css', 'src\\styles\\tokens.css'])
      expect(isSourceFile(cwd, { ...config, exclude: [written] }, join(cwd, 'src', 'styles', 'tokens.css'))).toBe(false)
    expect(isSourceFile(cwd, { ...config, css: 'src\\tokens.css' }, join(cwd, 'src', 'tokens.css'))).toBe(false)
    expect(isSourceFile(cwd, config, join(cwd, 'src', 'styles', 'tokens.css'))).toBe(true)
  })
})
