import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { copyField, freeKey, newField } from '../src/components/forms/types'
import { fileProblem, guidedSteps, visibleFields, withName, type FormField, type Rule } from '../src/shared/forms/logic'

const make = (id: string, extra: Partial<FormField> = {}): FormField => ({ ...newField('text', []), id, key: id, label: id, ...extra })
const when = (...rules: Rule[]) => ({ match: 'all' as const, rules })
const ids = (fields: FormField[]) => fields.map((f) => f.id)

it('keeps the website and preview copies the same', () => {
  const root = new URL('../../', import.meta.url)
  for (const folder of ['forms', 'related']) {
    const names = readdirSync(new URL(`src/shared/${folder}`, root))
    expect(readdirSync(new URL(`admin/src/shared/${folder}`, root))).toEqual(names)
    for (const name of names)
      expect(readFileSync(new URL(`admin/src/shared/${folder}/${name}`, root), 'utf8'), name).toBe(readFileSync(new URL(`src/shared/${folder}/${name}`, root), 'utf8'))
  }
})

describe('conditions', () => {
  const kind = make('kind')
  const place = make('place', { condition: when({ field: 'kind', op: 'is', value: 'Event' }) })
  const floor = make('floor', { condition: when({ field: 'place', op: 'filled', value: '' }) })

  it('shows a field only when its condition holds', () => {
    expect(ids(visibleFields([kind, place, floor], {}))).toEqual(['kind'])
    expect(ids(visibleFields([kind, place, floor], { kind: ['event'], place: ['Goa'] }))).toEqual(['kind', 'place', 'floor'])
  })
  it('treats a field that is not shown as unanswered', () => {
    expect(ids(visibleFields([kind, place, floor], { kind: ['Other'], place: ['Goa'] }))).toEqual(['kind'])
  })
  it('reads every comparison', () => {
    const shown = (rule: Partial<Rule>, answer: string[]) => visibleFields([kind, make('x', { condition: when({ field: 'kind', op: 'is', value: 'a', ...rule }) })], { kind: answer }).length === 2
    expect([shown({}, ['b', 'a']), shown({ op: 'is_not' }, ['a']), shown({ op: 'contains' }, ['cat']), shown({ op: 'empty' }, [])]).toEqual([true, false, true, true])
  })
})

describe('guided questions', () => {
  const form = { fields: [make('a'), make('b'), make('c', { condition: when({ field: 'a', op: 'filled', value: '' }) }), make('d', { enabled: false })], guided: { steps: [{ fields: ['b'], question: 'B?', hint: '' }, { fields: ['a', 'c'], question: 'A?', hint: '' }] } }
  it('follows the steps, the conditions and the answers', () => {
    expect(guidedSteps(form, {}).map((s) => ids(s.fields))).toEqual([['b'], ['a']])
    expect(guidedSteps(form, { a: ['x'] }).map((s) => ids(s.fields))).toEqual([['b'], ['a', 'c']])
  })
  it('asks fields without a question of their own last, by label', () => {
    expect(guidedSteps({ ...form, guided: { steps: [form.guided.steps[0]] } }, {}).map((s) => s.question)).toEqual(['B?', 'a'])
  })
  it('leaves the name out cleanly', () => {
    expect(withName('Thanks, {name}. Which company is this for?', 'Asha')).toBe('Thanks, Asha. Which company is this for?')
    expect(withName('Thanks, {name}. Which company is this for?', '')).toBe('Which company is this for?')
    expect(withName('How should we reach you, {name}?', '')).toBe('How should we reach you?')
  })
})

it('names new fields without clashes', () => {
  expect(freeKey('Event Location!', [])).toBe('event_location')
  expect(freeKey('Consent', [])).toBe('consent_2')
  const a = make('city', { label: 'City' })
  const copy = copyField(a, [a])
  expect([copy.key, copy.id === a.id]).toEqual(['city_copy', false])
})

it('checks chosen files before they are sent', () => {
  const field = make('f', { type: 'file', validation: { accept: ['.pdf'], max_files: 1, max_mb: 1 } })
  const file = (name: string, size = 10) => ({ name, size }) as File
  expect(fileProblem(field, [file('a.PDF')])).toBe('')
  expect(fileProblem(field, [file('a.exe')])).toContain('not an accepted')
  expect(fileProblem(field, [file('a.pdf', 2e6)])).toContain('larger than 1 MB')
  expect(fileProblem(field, [file('a.pdf'), file('b.pdf')])).toContain('1 file')
})
