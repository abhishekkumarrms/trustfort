import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LOOK_PRESETS, lookFilter, lookTint } from '../src/lib/hero-look'
import { blankItem, buildSchema, groupFields } from '../src/lib/schema'
import type { FieldDef } from '../src/lib/types'

const field = (kind: string, extra: object = {}) => ({ name: 'x', label: 'X', kind, required: false, ...extra }) as unknown as FieldDef
const ok = (f: FieldDef, value: unknown, strict = true) => buildSchema([f], strict).safeParse({ x: value }).success

describe('field checks', () => {
  it('asks for required fields only when publishing', () => {
    for (const [kind, empty] of [['text', ' '], ['image', null], ['richtext', '<p>&nbsp;</p>'], ['ref', null], ['number', null]] as const) {
      expect(ok(field(kind, { required: true }), empty), kind).toBe(false)
      expect(ok(field(kind, { required: true }), empty, false), kind).toBe(true)
      expect(ok(field(kind), empty), kind).toBe(true)
    }
    expect(ok(field('richtext', { required: true }), '<p><img src="/a.jpg"></p>')).toBe(true)
  })

  it('allows safe links only', () => {
    for (const link of ['/contact', '#top', 'https://trustfort.in', 'mailto:a@b.in', 'tel:+911']) expect(ok(field('link'), link), link).toBe(true)
    for (const link of ['javascript:alert(1)', '//evil.test', 'contact', 'data:text/html,x']) expect(ok(field('link'), link), link).toBe(false)
  })

  it('keeps numbers and lists inside their limits', () => {
    const speed = field('number', { min: 0.25, max: 2 })
    expect([0.2, 0.25, 2, 2.1].map((n) => ok(speed, n))).toEqual([false, true, true, false])
    const photos = field('list', { max: 5, required: true, fields: [field('image', { name: 'image', required: true })] })
    const rows = (n: number) => Array.from({ length: n }, () => ({ image: 'id' }))
    expect([0, 1, 5, 6].map((n) => ok(photos, rows(n)))).toEqual([false, true, true, false])
    expect(ok(photos, [{ image: null }])).toBe(false)
  })

  it('checks web addresses and email', () => {
    expect(['planning-a-pavilion', 'Planning', 'a--b', '-a'].map((s) => ok(field('slug'), s))).toEqual([true, false, false, false])
    expect(['a@b.in', 'a@b', 'a b@c.in'].map((s) => ok(field('email'), s))).toEqual([true, false, false])
  })
})

it('starts new rows from the defaults, never sharing them', () => {
  const f = field('strings', { default: [] })
  const [a, b] = [blankItem([f]), blankItem([f])]
  expect(a).toEqual({ x: [] })
  expect(a.x).not.toBe(b.x)
})

it('collects fields into their groups in order', () => {
  const groups = groupFields([field('text', { name: 'a' }), field('text', { name: 'b', group: 'Media' }), field('text', { name: 'c' })])
  expect(groups.map((g) => [g.name, g.fields.map((f) => f.name)])).toEqual([['', ['a', 'c']], ['Media', ['b']]])
})

describe('hero look', () => {
  it('leaves the original footage alone', () => {
    const original = { ...LOOK_PRESETS.original, preset: 'original' } as Parameters<typeof lookFilter>[0]
    expect(lookFilter(original)).toBeFalsy()
    expect(lookTint(original)).toBeFalsy()
  })
  it('gives every preset all of its settings', () => {
    const names = Object.keys(LOOK_PRESETS.original).sort()
    for (const [name, look] of Object.entries(LOOK_PRESETS)) expect(Object.keys(look).sort(), name).toEqual(names)
  })
})

it('previews with the same code as the website', () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
  expect(read('admin/src/lib/hero-look.ts')).toBe(read('src/cms/hero-look.ts'))
  expect(read('admin/src/components/slideshow.tsx')).toBe(read('src/cms/Slideshow.tsx'))
})
