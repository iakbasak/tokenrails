import { describe, expect, it } from 'vitest'
import { readTokens } from '../src/adapters/index.js'
import { addToken } from '../src/core/add.js'
import { brief } from '../src/core/brief.js'
import { buildCss } from '../src/core/build.js'
import { defaults } from '../src/core/config.js'

/** The W3C Design Tokens format, stable version 2025.10: https://www.designtokens.org/tr/2025.10/format/ */
const px = (value: number) => ({ value, unit: 'px' })
const srgb = (components: unknown[], more = {}) => ({ colorSpace: 'srgb', components, ...more })
const file = {
  color: {
    $type: 'color',
    blue: { $value: srgb([0, 0.4, 0.8], { hex: '#0066cc' }), $description: 'Links' },
    link: { $value: '{color.blue}', $description: 'Link text' },
  },
  space: { $type: 'dimension', md: { $value: px(16), $description: 'Padding' } },
}
const read = (json: object) => readTokens('tokens.json', JSON.stringify(json)).tokens
const values = (json: object) => Object.fromEntries(read(json).map((t) => [t.name, t.value]))
const value = ($type: string, $value: unknown) => values({ x: { $type, $value } }).x

describe('the 2025.10 token format', () => {
  it('reads colour and dimension objects as CSS, and an alias as the value it names', () => {
    expect(read(file)).toEqual([
      { name: 'color-blue', value: '#0066cc', usage: 'Links' },
      { name: 'color-link', value: '#0066cc', usage: 'Link text' },
      { name: 'space-md', value: '16px', usage: 'Padding' },
    ])
    const text = brief(readTokens('tokens.json', JSON.stringify(file)), [], defaults)
    expect(text).toContain('--color-link #0066cc: Link text')
    expect(text).not.toContain('[object Object]')
  })

  it('writes sRGB, HSL and HWB as hex, wider colour spaces as their CSS function, and keeps their fallback hex', () => {
    expect(value('color', srgb([0, 0, 0], { alpha: 0.1 }))).toBe('rgb(0 0 0 / 0.1)')
    expect(value('color', { colorSpace: 'hsl', components: [210, 100, 40] })).toBe('#0066cc')
    expect(value('color', { colorSpace: 'hsl', components: ['none', 0, 100] })).toBe('#ffffff')
    expect(value('color', { colorSpace: 'hwb', components: [210, 0, 20] })).toBe('#0066cc')
    expect(value('color', { colorSpace: 'oklch', components: [0.6, 0.1, 250], alpha: 0.5 })).toBe('oklch(0.6 0.1 250 / 0.5)')
    expect(read({ x: { $type: 'color', $value: { colorSpace: 'display-p3', components: [1, 0.5, 0], hex: '#FF7A00' } } })[0]).toMatchObject({
      value: 'color(display-p3 1 0.5 0)',
      hex: '#ff7a00',
    })
  })

  it('reads the other types', () => {
    const black = srgb([0, 0, 0], { alpha: 0.1 })
    const shadow = { color: black, offsetX: px(0), offsetY: px(1), blur: px(2), spread: px(0) }
    expect(value('duration', { value: 150, unit: 'ms' })).toBe('150ms')
    expect(value('cubicBezier', [0.4, 0, 0.2, 1])).toBe('cubic-bezier(0.4, 0, 0.2, 1)')
    expect(value('fontFamily', ['Helvetica Neue', 'Arial', 'sans-serif'])).toBe('"Helvetica Neue", Arial, sans-serif')
    expect(value('fontWeight', 'semi-bold')).toBe('600')
    expect(value('number', 1.5)).toBe('1.5')
    expect(value('shadow', shadow)).toBe('0 1px 2px rgb(0 0 0 / 0.1)')
    expect(value('shadow', [shadow, { ...shadow, spread: px(3), inset: true }])).toBe('0 1px 2px rgb(0 0 0 / 0.1), inset 0 1px 2px 3px rgb(0 0 0 / 0.1)')
    expect(value('border', { color: srgb([1, 0, 0]), width: px(1), style: 'solid' })).toBe('1px solid #ff0000')
    expect(value('transition', { duration: { value: 0.2, unit: 's' }, delay: { value: 0, unit: 'ms' }, timingFunction: [0, 0, 1, 1] })).toBe(
      '0.2s cubic-bezier(0, 0, 1, 1)',
    )
    expect(
      value('gradient', [
        { color: srgb([1, 0, 0]), position: 0 },
        { color: srgb([0, 0, 1]), position: 1 },
      ]),
    ).toBe('#ff0000 0%, #0000ff 100%')
    const type = { fontFamily: ['Inter', 'sans-serif'], fontSize: px(24), fontWeight: 'bold', letterSpacing: px(-0.5), lineHeight: 1.2 }
    expect(read({ title: { $type: 'typography', $value: type, $description: 'Page titles.' } })[0]).toMatchObject({
      value: '700 24px/1.2 Inter, sans-serif',
      usage: 'Page titles. (Set letter-spacing: -0.5px with it.)',
    })
  })

  it('names a $root token after its group', () => {
    const json = { color: { $type: 'color', accent: { $root: { $value: srgb([1, 0, 0]) }, soft: { $value: '{color.accent.$root}' } } } }
    expect(values(json)).toEqual({ 'color-accent': '#ff0000', 'color-accent-soft': '#ff0000' })
  })

  it('follows $ref to a token, to a part of one, and through an alias', () => {
    const json = {
      ...file,
      a: { $ref: '#/color/blue' },
      b: { $type: 'dimension', $value: { value: { $ref: '#/space/md/$value/value' }, unit: 'rem' } },
      c: { $type: 'color', $value: { colorSpace: 'srgb', components: [{ $ref: '#/color/link/$value/components/2' }, 0, 0] } },
      'a/b': { $value: '1px' },
      d: { $ref: '#/a~1b' },
    }
    expect(values(json)).toMatchObject({ a: '#0066cc', b: '16rem', c: '#cc0000', d: '1px' })
  })

  it('gives a group what it $extends, with its own tokens first and references to the final values', () => {
    const json = {
      input: { field: { width: { $value: '10px' }, height: { $value: '4px' } } },
      amount: { $extends: '{input}', field: { width: { $value: '99px' }, both: { $value: '{amount.field.height}' } } },
      price: { $extends: '{amount}' },
    }
    expect(values(json)).toMatchObject({
      'amount-field-width': '99px',
      'amount-field-height': '4px',
      'amount-field-both': '4px',
      'price-field-width': '99px',
    })
  })

  it('refuses an $extends in a circle or to nothing', () => {
    const t = { $value: '1px' }
    expect(() => read({ a: { $extends: '{b}', t }, b: { $extends: '{a}' } })).toThrow(/circle/)
    expect(() => read({ a: { t, inner: { $extends: '{a}' } } })).toThrow(/circle/)
    expect(() => read({ a: { $extends: '{gone}', t } })).toThrow(/\{gone\}, which is not a group/)
  })

  it('leaves an alias to nothing, or in a circle, as written, and out of the compiled CSS', () => {
    const json = { a: { $value: '{b}' }, b: { $value: '{a}' }, c: { $value: '{gone}' }, d: { $value: '4px' } }
    expect(values(json)).toEqual({ a: '{b}', b: '{a}', c: '{gone}', d: '4px' })
    const css = buildCss(readTokens('tokens.json', JSON.stringify(json)), 'tokens.json')
    expect(css).toContain('--d: 4px;')
    expect(css).toContain('/* --c left out: {gone} has no CSS value */')
  })

  it('says a resolver file is not read, instead of reading it as tokens', () => {
    expect(() => read({ version: '2025.10', resolutionOrder: [{ $ref: '#/sets/base' }], sets: { base: { sources: [file] } } })).toThrow(/resolver/)
  })

  it('reads a file with no tokens yet', () => {
    expect(read({ $schema: 'https://www.designtokens.org/schemas/2025.10/format.json', color: {} })).toEqual([])
  })
})

describe('add to a 2025.10 file', () => {
  const add = (name: string, v: string, json: object = file) => {
    const r = addToken('tokens.json', JSON.stringify(json, null, 2), name, v, 'Note.')
    if ('error' in r) throw new Error(r.error)
    return { json: JSON.parse(r.content), values: values(JSON.parse(r.content)) }
  }

  it('writes objects, with a $type unless the group has it', () => {
    expect(add('color-red', '#ff0000').json.color.red).toEqual({ $value: srgb([1, 0, 0], { hex: '#ff0000' }), $description: 'Note.' })
    expect(add('space-lg', '1.5rem').json.space.lg).toEqual({ $value: { value: 1.5, unit: 'rem' }, $description: 'Note.' })
    expect(add('motion-fast', '180ms').json['motion-fast']).toEqual({ $type: 'duration', $value: { value: 180, unit: 'ms' }, $description: 'Note.' })
    expect(add('weight-bold', '700').json['weight-bold']).toMatchObject({ $type: 'fontWeight', $value: 700 })
    expect(add('font-body', '"Helvetica Neue", sans-serif').json['font-body']).toMatchObject({ $type: 'fontFamily', $value: ['Helvetica Neue', 'sans-serif'] })
  })

  it('reads back what it wrote', () => {
    for (const [name, v] of [
      ['color-a', '#7a3e1d'],
      ['color-b', 'rgb(18 52 86 / 0.25)'],
      ['color-c', 'oklch(0.6 0.1 250)'],
      ['ease-out', 'cubic-bezier(0, 0, 0.58, 1)'],
      ['leading-body', '1.5'],
      ['shadow-card', '0 1px 2px rgb(0 0 0 / 0.1), inset 0 0 0 1px #ff0000'],
    ])
      expect(add(name, v).values[name]).toBe(v)
  })

  it('writes var() as an alias, alone and in a shadow', () => {
    expect(add('focus', 'var(--color-blue)').json.focus).toEqual({ $value: '{color.blue}', $description: 'Note.' })
    const ring = add('ring', '0 0 0 3px var(--color-blue)')
    expect(ring.json.ring.$value).toMatchObject({ color: '{color.blue}', spread: px(3) })
    expect(ring.values.ring).toBe('0 0 0 3px #0066cc')
  })

  it('refuses what the format cannot hold, and a copy of a token the system has', () => {
    expect(() => add('tracking-tight', '-0.01em')).toThrow(/can't write -0.01em/)
    expect(() => add('focus', 'var(--gone)')).toThrow(/can't write/)
    expect(() => add('brand', '#06c')).toThrow(/already has #06c as var\(--color-blue\)/)
  })

  it('leaves the rest of the file as it was, colour components on one line included', () => {
    const before = '{\n  "ink": {\n    "$type": "color",\n    "$value": {\n      "colorSpace": "srgb",\n      "components": [0, 0.4, 0.8]\n    }\n  }\n}\n'
    const r = addToken('tokens.json', before, 'space-1', '4px', 'Tight.')
    expect('content' in r && r.content.startsWith(before.slice(0, -5))).toBe(true)
  })
})
