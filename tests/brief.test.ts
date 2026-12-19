import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { brief, declaredProps } from '../src/core/brief.js'
import { readComponents } from '../src/core/components.js'

const config = { tokens: 'design/tokens.json', include: ['src'], exclude: [], runtime: [], off: [] }

describe('brief', () => {
  const set = readTokens(
    't.json',
    JSON.stringify({
      color: {
        tokens: [
          { name: 'gray-1', value: '#eeeeee', usage: 'Palette step.' },
          { name: 'gray-2', value: '#cccccc', usage: 'Palette step.' },
          { name: 'gray-3', value: '#999999', usage: 'Palette step.' },
          { name: 'ink', value: '#111111', usage: 'Body text. 17:1 on surface.' },
          { name: 'odd', value: '#123456' },
        ],
      },
    }),
  )
  const components = readComponents(
    JSON.stringify({
      Button: { usage: 'Every action.', import: '@/components/Button', replaces: ['button'], props: { variant: ['primary', 'ghost'] }, locked: ['padding'] },
      Card: { class: 'card', modifiers: ['featured'], locked: ['background'] },
      Badge: { usage: 'A status.', example: '<Badge tone="success">Paid</Badge>' },
    }),
    process.cwd(),
  )
  const text = brief(set, components, { ...config, css: 'src/tokens.css', decisions: 'auto' as const })

  it('lists every token with its value and usage note, one line for a run that shares a note', () => {
    expect(text).toContain('--gray-1 #eeeeee, --gray-2 #cccccc, --gray-3 #999999: Palette step.')
    expect(text).toContain('--ink #111111: Body text. 17:1 on surface.')
    expect(text).toContain('--odd #123456: (no usage note)')
  })

  it('lists every component with its import, variants, what it replaces and what it owns', () => {
    expect(text).toContain('<Button> from @/components/Button. Every action. variant=primary|ghost. instead of <button>. owns padding.')
    expect(text).toContain('.card modifiers: card--featured. owns background.')
    // An example the agent can copy, as the guideline gives it
    expect(text).toMatch(/^<Badge> A status\. e\.g\. <Badge tone="success">Paid<\/Badge>$/m)
  })

  it('says what the agent must not edit and how autopilot decides', () => {
    expect(text).toContain('src/tokens.css is built from design/tokens.json automatically: never edit it.')
    expect(text).toContain('Decisions: auto.')
  })

  it('says how decisions go in ask mode too, so an agent that misses .tokenrails.json adds what the task needs', () => {
    const ask = brief(set, components, config)
    expect(ask).toContain('Decisions: ask (the default)')
    expect(ask).toContain('add it with a usage note and go on')
  })

  it('reads the props a component declares in its source, so the agent need not open it', () => {
    const source = [
      "export interface ModalProps extends Omit<ComponentPropsWithoutRef<'div'>, 'title'> {",
      '  /** Size. */',
      "  size?: 'sm' | 'md'",
      '  open: boolean',
      '  onClose?: () => void;',
      '  children?: ReactNode',
      '}',
    ].join('\n')
    expect(declaredProps(source, ['size'])).toEqual(['open: boolean', 'onClose?: () => void'])
    const modal = readComponents(JSON.stringify({ Modal: { files: ['src/Modal.tsx'], props: { size: ['sm', 'md'] } } }), '/p')
    expect(brief(set, modal, config, (f) => (f === resolve('/p/src/Modal.tsx') ? source : undefined))).toContain(
      '<Modal> size=sm|md. props open: boolean; onClose?: () => void.',
    )
  })

  it("folds a large system's tokens without notes into one line a group, like Primer's per-component tokens", () => {
    const lines = [':root {', '  --fgColor-default: #1f2328; /** Default text color */']
    for (let n = 0; n < 210; n++) lines.push(`  --button-x${n}-bgColor: #ffffff;`)
    lines.push('  --focus-ring: #0969da;', '}')
    const big = brief(readTokens('primer.css', lines.join('\n')), [], { ...config, tokens: 'design/primer.css' })
    expect(big).toContain('--fgColor-default #1f2328: Default text color')
    expect(big).toContain('--focus-ring #0969da: (no usage note)')
    expect(big).toContain('--button-* 210 more without usage notes (e.g. --button-x0-bgColor); look them up in design/primer.css')
    expect(big).not.toContain('--button-x1-bgColor')
    // A small system lists every token, notes or not
    expect(text).toContain('--odd #123456: (no usage note)')
  })
})
