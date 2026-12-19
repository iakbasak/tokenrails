import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cvaVariants, detectShadcn, draftShadcnComponents } from '../src/core/shadcn.js'
import { normalize } from '../src/core/suggest.js'

const scenario = resolve('tests/scenarios/shadcn')

describe('shadcn/ui', () => {
  it('reads OKLCH colours as the sRGB they are', () => {
    expect(normalize('oklch(1 0 0)')).toBe('#ffffff')
    expect(normalize('oklch(0.145 0 0)')).toBe('#0a0a0a')
    expect(normalize('oklch(0.556 0 0)')).toBe('#737373')
    expect(normalize('oklch(62.8% 0.2577 29.23)')).toBe('#ff0000')
    // Not opaque: not a plain colour
    expect(normalize('oklch(1 0 0 / 50%)')).toBe('oklch(1 0 0 / 50%)')
  })

  it("finds the theme CSS and the components folder in shadcn's components.json", () => {
    expect(detectShadcn(scenario)).toEqual({ css: 'src/index.css', ui: 'src/components/ui', importBase: '@/components/ui', include: ['src'] })
    expect(detectShadcn(resolve('tests/fixtures/project'))).toBeUndefined()
  })

  it("reads a component's cva() variants, quoted keys included", () => {
    const source = `const v = cva("a b", { variants: { variant: { default: "x", outline: "y { z }" }, size: { sm: "h-8", "icon-sm": "size-8" } }, defaultVariants: { variant: "default" } })`
    expect(cvaVariants(source)).toEqual({ variant: ['default', 'outline'], size: ['sm', 'icon-sm'] })
    expect(cvaVariants('export const A = 1')).toEqual({})
  })

  it('drafts a guideline for each component shadcn added, with its import, file, variants and what it replaces', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-shadcn-'))
    cpSync(scenario, dir, { recursive: true })
    rmSync(join(dir, 'design'), { recursive: true })
    const g = draftShadcnComponents(dir, detectShadcn(dir)!) as Record<
      string,
      { import: string; files: string[]; replaces?: string[]; props?: Record<string, string[]> }
    >
    expect(Object.keys(g).filter((k) => !k.startsWith('$'))).toEqual(['Badge', 'Button', 'Card', 'Input', 'Table'])
    expect(g.Button.import).toBe('@/components/ui/button')
    expect(g.Button.files).toEqual(['src/components/ui/button.tsx'])
    expect(g.Button.replaces).toEqual(['button'])
    expect(g.Button.props?.variant).toEqual(['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'])
    expect(g.Table.replaces).toEqual(['table'])
  })
})
