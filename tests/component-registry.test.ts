import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { checkFile, format } from '../src/core/check.js'
import { loadComponents, readComponents } from '../src/core/components.js'

const config = { tokens: 'tokens.css', include: ['src'], exclude: [] as string[], runtime: [] as string[], off: [] as string[] }
const tokens = readTokens('tokens.css', ':root {\n  --space-4: 16px;\n}')
const components = readComponents(
  JSON.stringify({
    Button: {
      usage: 'Every action.',
      import: '@/components/Button',
      files: ['src/components/Button/Button.tsx'],
      replaces: ['button'],
      props: { variant: ['primary', 'ghost'] },
      example: '<Button variant="primary">Save</Button>',
    },
    Modal: { usage: 'A focused task on top of the page.', import: '@/components/Modal', files: ['src/components/Modal/Modal.tsx'], replaces: ['dialog'] },
    Table: { usage: 'Rows of records.', import: '@/components/Table', files: ['src/components/Table/Table.tsx'], replaces: ['table'] },
    Dropzone: { usage: 'Dropping files to upload.', files: [] },
    Card: { class: 'card' },
  }),
  process.cwd(),
)
const registry = (file: string, source: string) =>
  checkFile(file, source, tokens, config, components)
    .filter((f) => f.rule === 'component-registry')
    .map((f) => [f.line, f.found, f.suggestion])

describe('component registry', () => {
  it('names the component a new one copies, by its name or a common alias', () => {
    expect(registry('src/components/CustomDialog/CustomDialog.tsx', 'export function CustomDialog() {\n  return <div />\n}')).toEqual([
      [1, 'CustomDialog', '<Modal> from @/components/Modal'],
    ])
    expect(registry('src/components/PrimaryButton.tsx', 'export const PrimaryButton = () => <a />')).toEqual([
      [1, 'PrimaryButton', '<Button> from @/components/Button'],
    ])
    expect(registry('src/components/CtaLink.tsx', 'export function CtaLink() {}')[0][2]).toBe('<Button> from @/components/Button')
  })

  it('shows how to use the one it copies: usage, variants and an example to copy', () => {
    const f = checkFile('src/components/PrimaryButton.tsx', 'export const PrimaryButton = () => <a />', tokens, config, components).find(
      (x) => x.rule === 'component-registry',
    )
    expect(format(f!, process.cwd())).toContain('\n    Button: Every action. variant=primary|ghost.\n    e.g. <Button variant="primary">Save</Button>')
  })

  it('names it by the element it renders when the name gives nothing away', () => {
    expect(registry('src/components/VersionList.tsx', 'export function VersionList() {\n  return <table></table>\n}')).toEqual([
      [1, 'VersionList', '<Table> from @/components/Table'],
    ])
  })

  it('only asks for a guideline when the new component is built on the one it looks like', () => {
    const f = checkFile(
      'src/components/ConfirmDialog.tsx',
      'export function ConfirmDialog() {\n  return <Modal open>Sure?</Modal>\n}',
      tokens,
      config,
      components,
    ).find((x) => x.rule === 'component-registry')
    expect(f?.message).toBe('ConfirmDialog is not in the component guidelines: register it with a usage note before using it')
    expect(f?.suggestion).toBeUndefined()
  })

  it('asks for a guideline for a new component that copies none', () => {
    const f = checkFile('src/components/Rating.tsx', 'export function Rating() {}', tokens, config, components).find((x) => x.rule === 'component-registry')
    expect(f?.message).toBe('Rating is not in the component guidelines: register it with a usage note before using it')
    expect(f?.suggestion).toBeUndefined()
  })

  it('passes registered components, their own folders, pages, stories and tests', () => {
    expect(registry('src/components/Dropzone/Dropzone.tsx', 'export function Dropzone() {}')).toEqual([])
    expect(registry('src/components/Button/ButtonGroup.tsx', 'export function ButtonGroup() {}')).toEqual([])
    expect(registry('src/pages/MediaPage.tsx', 'export function MediaPage() {}')).toEqual([])
    expect(registry('src/components/Fancy.stories.tsx', 'export const Primary = {}')).toEqual([])
    expect(registry('src/components/useUpload.tsx', 'export function useUpload() {}')).toEqual([])
  })

  it('does nothing without component guidelines', () => {
    expect(
      checkFile('src/components/CustomDialog.tsx', 'export function CustomDialog() {}', tokens, config, []).filter((f) => f.rule === 'component-registry'),
    ).toEqual([])
  })
})

describe('component findings carry what the agent needs to use the component', () => {
  it('adds the usage note, variants and the props its source declares', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tokenrails-'))
    mkdirSync(join(dir, 'design'))
    mkdirSync(join(dir, 'src/components/Modal'), { recursive: true })
    writeFileSync(
      join(dir, 'design/components.json'),
      JSON.stringify({
        Modal: {
          usage: 'A focused task.',
          import: '@/components/Modal',
          files: ['src/components/Modal/Modal.tsx'],
          replaces: ['dialog'],
          props: { size: ['sm', 'md'] },
        },
      }),
    )
    writeFileSync(
      join(dir, 'src/components/Modal/Modal.tsx'),
      'export interface ModalProps {\n  size?: "sm" | "md"\n  open: boolean\n  onClose?: () => void\n}\n',
    )
    const list = loadComponents(dir, undefined)
    const [f] = checkFile(join(dir, 'src/Page.tsx'), '<dialog open>Hi</dialog>', tokens, config, list).filter((x) => x.rule === 'component-reuse')
    expect(format(f, dir)).toBe(
      'src/Page.tsx:1  component-reuse  hand-written <dialog> where Modal exists\n    use <Modal> from @/components/Modal\n    Modal: A focused task. size=sm|md. props open: boolean; onClose?: () => void.',
    )
  })
})
