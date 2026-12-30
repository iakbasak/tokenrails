import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { checkFile } from '../src/core/check.js'
import { propertyOfClass, readComponents } from '../src/core/components.js'
import { elements } from '../src/core/markup.js'

const config = { tokens: 'tokens.css', include: ['src'], exclude: [] as string[], runtime: [] as string[], off: [] as string[] }
const tokens = readTokens('tokens.css', ':root {\n  --space-4: 16px;\n  --space-6: 24px;\n  --surface: #ffffff;\n}')
const components = readComponents(
  JSON.stringify({
    Button: {
      usage: 'Every action: submit, confirm, open a dialog.',
      import: '@/components/Button',
      files: ['src/components/Button.tsx'],
      replaces: ['button'],
      props: { variant: ['primary', 'secondary', 'ghost'] },
      locked: ['background', 'color', 'padding', 'border-radius'],
    },
    Card: { usage: 'A group of related content.', class: 'card', modifiers: ['featured'], locked: ['padding', 'border-radius', 'background'] },
    Link: { replaces: ['a'] },
    Input: { import: '@/components/Input', replaces: ['input'] },
  }),
  process.cwd(),
)
const run = (source: string, file = 'src/Pricing.tsx') =>
  checkFile(file, source, tokens, config, components)
    .filter((f) => f.rule.startsWith('component-'))
    .map((f) => [f.rule, f.line, f.found, f.suggestion])

describe('component reuse', () => {
  it('catches a hand-written element where a component exists', () => {
    expect(run('<div>\n  <button onClick={() => go(a > b)}>Buy</button>\n</div>')).toEqual([
      ['component-reuse', 2, '<button>', '<Button> from @/components/Button'],
    ])
    expect(run('<a href="/plans">Plans</a>')).toEqual([['component-reuse', 1, '<a>', '<Link>']])
  })

  it('leaves elements named in comments alone', () => {
    expect(run('// a <button> because the row is one\n/**\n * Not an `<input>`.\n */\n<div>{/* <a href="/"> */}</div>')).toEqual([])
    expect(run('<!-- <button>Old</button> -->', 'src/page.html')).toEqual([])
  })

  it('leaves inputs nobody sees alone: hidden fields and the hidden file picker an upload button opens', () => {
    expect(run('<input type="hidden" name="id" value={id} />')).toEqual([])
    expect(run('<input ref={picker} type="file" accept="image/*" multiple hidden onChange={add} />')).toEqual([])
    expect(run('<input type="file" className="sr-only" />')).toEqual([])
    expect(run('<input type="file" style={{ display: "none" }} />')).toEqual([])
    // A file input people see, and every other input, is still the Input component's
    expect(run('<input type="file" />')).toEqual([['component-reuse', 1, '<input>', '<Input> from @/components/Input']])
    expect(run('<input type="text" hidden={collapsed} />')).toEqual([['component-reuse', 1, '<input>', '<Input> from @/components/Input']])
  })

  it("leaves another component's own buttons alone: a segmented control's or a menu's items", () => {
    const system = readComponents(
      JSON.stringify({
        Button: { class: 'btn', replaces: ['button'] },
        SegmentedControl: { class: 'seg', parts: ['button'] },
        SideNav: { class: 'admin__nav', parts: ['button'] },
        Panel: { class: 'panel' },
      }),
      process.cwd(),
    )
    const reuse = (source: string) =>
      checkFile('page.html', source, tokens, config, system)
        .filter((f) => f.rule === 'component-reuse')
        .map((f) => f.line)
    // Right inside the component, or carrying a part of its class
    expect(reuse('<div class="seg">\n  <button class="on">Day</button>\n  <button>Week</button>\n</div>')).toEqual([])
    expect(reuse('<nav class="admin__nav"><button>Orders</button></nav>')).toEqual([])
    expect(reuse('<button class="seg__item">Day</button>')).toEqual([])
    // A button in a component that doesn't list it as a part, or after the control has closed, is still the Button's
    expect(reuse('<section class="panel">\n  <button>Save</button>\n</section>')).toEqual([2])
    expect(reuse('<div class="seg"><button>Day</button></div>\n<button>Save</button>')).toEqual([2])
  })

  it("leaves the component's own file alone", () => {
    expect(run('export const Button = (p) => <button {...p} />', 'src/components/Button.tsx')).toEqual([])
  })

  it("leaves every component's own files alone: an IconButton is built on a <button>", () => {
    const system = readComponents(
      JSON.stringify({
        Button: { files: ['src/components/Button.tsx'], replaces: ['button'], locked: ['border-radius'] },
        IconButton: { files: ['src/components/IconButton.tsx', 'src/components/IconButton.css'], locked: ['border-radius'] },
      }),
      process.cwd(),
    )
    const reuse = (source: string, file: string) => checkFile(file, source, tokens, config, system).filter((f) => f.rule === 'component-reuse')
    expect(reuse('export const IconButton = (p) => <button {...p} />', 'src/components/IconButton.tsx')).toEqual([])
    expect(reuse('.icon-button { border-radius: 0; }', 'src/components/IconButton.css')).toEqual([])
    expect(reuse('<button>Go</button>', 'src/pages/Home.tsx')).toHaveLength(1)
  })

  it('does not read TypeScript generics as tags', () => {
    expect(run('const [plan, setPlan] = useState<button>(null)')).toEqual([])
  })

  it('asks for the class when the component is a CSS class', () => {
    const own = readComponents(JSON.stringify({ Button: { class: 'button', replaces: ['button'] } }), process.cwd())
    const f = checkFile('src/a.html', '<button class="button">A</button>\n<button class="pricing__cta">B</button>', tokens, config, own)
    expect(f.map((x) => [x.line, x.message, x.suggestion])).toEqual([[2, '<button> without the class button', 'the class button']])
  })

  it('catches a look-alike class that re-creates the component', () => {
    const css = '.pricing__card {\n  padding: var(--space-6);\n  background: var(--surface);\n}\n.card-grid { display: grid; gap: var(--space-4); }'
    expect(run(css, 'src/pricing.css')).toEqual([['component-reuse', 1, '.pricing__card', 'the class card']])
    expect(checkFile('src/p.css', css, tokens, config, components)[0].message).toBe('.pricing__card re-creates Card (padding, background)')
  })
})

describe('component variants', () => {
  it('reads only the props of the component itself, not those of one inside or after it', () => {
    expect(run('<Button endContent={<Badge variant="info" className="p-4" style={{ padding: 4 }} />} />')).toEqual([])
    expect(run('<Button endContent={<Badge variant="info" />} variant="danger" />').map((f) => f[2])).toEqual(['variant="danger"'])
    const after = '\n/>\n<Badge variant="info">it\'s</Badge>'
    expect(run(`<Button\n  onClick={() => {\n    // the reader's order\n    go()\n  }}${after}`)).toEqual([])
    expect(run(`<Button\n  endContent={<p>it's</p>}${after}`)).toEqual([])
  })

  it('catches a prop value the guideline does not list', () => {
    expect(run('<Button variant="danger">Delete</Button>\n<Button variant={"ghost"} />\n<Button variant={kind} />')).toEqual([
      ['component-variants', 1, 'variant="danger"', 'one of primary, secondary, ghost'],
    ])
  })

  it('catches a modifier the card does not have, in markup and in stylesheets', () => {
    expect(run('<article className="card card--pro">')).toEqual([['component-variants', 1, 'card--pro', 'one of card--featured']])
    expect(run('.card--featured { outline: 0 }\n.card--pro { transform: none }\n.card--pro:hover { transform: none }', 'src/app.css')).toEqual([
      ['component-variants', 2, '.card--pro', 'one of card--featured'],
    ])
  })
})

describe('component overrides', () => {
  it('catches classes and inline styles that set what the component owns', () => {
    expect(run('<Button className="w-full rounded-none hover:bg-primary" style={{ paddingTop: 4 }}>')).toEqual([
      ['component-overrides', 1, 'rounded-none', 'a Button prop: variant (primary, secondary, ghost)'],
      ['component-overrides', 1, 'hover:bg-primary', 'a Button prop: variant (primary, secondary, ghost)'],
      ['component-overrides', 1, 'style padding-top', 'a Button prop: variant (primary, secondary, ghost)'],
    ])
    expect(run('<article className="card p-8 text-center">')).toEqual([['component-overrides', 1, 'p-8', 'a modifier: card--featured']])
  })

  it('catches a stylesheet that restyles the component in a context', () => {
    const css = `.card {\n  padding: var(--space-6);\n}\n.card:hover, .card--featured { background: var(--surface) }\n.pricing .card {\n  padding: var(--space-4);\n  transform: none;\n}\n.card .card__title { padding: 0 }\n@media (min-width: 40rem) {\n  .pricing > .card.plan { border-radius: 0 }\n}`
    expect(run(css, 'src/app.css')).toEqual([
      ['component-overrides', 6, '.pricing .card { padding }', 'a modifier: card--featured'],
      ['component-overrides', 11, '.pricing > .card.plan { border-radius }', 'a modifier: card--featured'],
    ])
  })

  it('reads nested stylesheets', () => {
    expect(run('.pricing {\n  .card { padding: 0; }\n  &__grid { gap: 0 }\n}', 'src/app.scss').map((f) => f[2])).toEqual(['.pricing .card { padding }'])
  })

  it('outside its own files, even the plain selector is an override when the component lists its files', () => {
    const own = readComponents(JSON.stringify({ Card: { class: 'card', files: ['src/card.css'], locked: ['padding'] } }), process.cwd())
    expect(checkFile('src/card.css', '.card { padding: 0 }', tokens, config, own)).toEqual([])
    expect(checkFile('src/page.css', '.card { padding: 0 }', tokens, config, own).map((f) => f.message)).toEqual([
      "`.card` overrides Card's padding, which the component owns; change the component, or add a variant to its guideline",
    ])
  })

  it('can be switched off like any rule', () => {
    expect(checkFile('src/a.tsx', '<button />', tokens, { ...config, off: ['component-reuse'] }, components)).toEqual([])
  })
})

describe('markup helpers', () => {
  it('maps Tailwind classes to the property they set', () => {
    expect(
      ['p-4', 'md:px-2', '-mt-2', 'text-lg', 'text-ink', 'text-center', 'rounded-t-lg', 'border-2', 'border-line', 'bg-cover', 'max-w-md', 'card'].map(
        propertyOfClass,
      ),
    ).toEqual(['padding', 'padding', 'margin', 'font-size', 'color', undefined, 'border-radius', 'border-width', 'border-color', undefined, 'width', undefined])
  })

  it('finds tags across lines, with arrows and comparisons inside braces', () => {
    expect(elements('<Button\n  onClick={() => a > b}\n  variant="ghost"\n/>').map((e) => [e.tag, e.line])).toEqual([['Button', 1]])
  })
})
