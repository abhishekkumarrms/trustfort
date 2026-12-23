/* Used by the website and by the admin preview (admin/src/shared). Keep both copies the same; a test checks it. */

export type FieldType = 'text' | 'textarea' | 'email' | 'phone' | 'number' | 'select' | 'radio' | 'checkbox' | 'date' | 'file' | 'url' | 'hidden'
export type RuleOp = 'is' | 'is_not' | 'contains' | 'filled' | 'empty'

export interface Rule {
  /** id of the field it looks at */
  field: string
  op: RuleOp
  value: string
}

export interface FormField {
  id: string
  /** The name the answer is sent and stored under. */
  key: string
  type: FieldType
  label: string
  placeholder: string
  help: string
  required: boolean
  enabled: boolean
  default: string
  validation: {
    min_length?: number
    max_length?: number
    min?: number
    max?: number
    accept?: string[]
    max_files?: number
    max_mb?: number
    /** What a hidden field records. */
    source?: string
  }
  options: string[]
  condition: { match: 'all' | 'any'; rules: Rule[] } | null
}

export interface GuidedStep {
  /** field ids asked together on one screen */
  fields: string[]
  question: string
  hint: string
}

export interface FormConfig {
  slug: string
  version: number
  name: string
  title: string
  description: string
  heading: string
  intro: string
  consent: string
  submit_label: string
  is_active: boolean
  guided: { steps: GuidedStep[] }
  fields: FormField[]
}

/** What the visitor has answered, by field id. A checkbox field can hold several. */
export type Answers = Record<string, string[]>

function holds(rule: Rule, answers: Answers) {
  const given = (answers[rule.field] ?? []).map((v) => v.trim().toLowerCase()).filter(Boolean)
  const wanted = rule.value.toLowerCase()
  if (rule.op === 'is') return given.includes(wanted)
  if (rule.op === 'is_not') return !given.includes(wanted)
  if (rule.op === 'contains') return given.some((v) => v.includes(wanted))
  return rule.op === 'filled' ? given.length > 0 : given.length === 0
}

/**
 * The enabled fields whose condition holds. A field that is not shown counts as unanswered for the
 * fields after it. The API applies the same rule (backend/app/services/forms.py, `visible`).
 */
export function visibleFields(fields: FormField[], answers: Answers): FormField[] {
  const known: Answers = {}
  return fields.filter((field) => {
    if (!field.enabled) return false
    const rules = field.condition?.rules ?? []
    const test = (rule: Rule) => holds(rule, known)
    if (rules.length && !(field.condition!.match === 'all' ? rules.every(test) : rules.some(test))) return false
    known[field.id] = answers[field.id] ?? []
    return true
  })
}

export const startingAnswers = (fields: FormField[]): Answers =>
  Object.fromEntries(fields.map((f) => [f.id, f.default && f.type !== 'hidden' ? [f.default] : []]))

/** The current answers of a form element. Chosen files appear by name; a field that is not on screen has its default. */
export function readAnswers(fields: FormField[], form: HTMLFormElement): Answers {
  const data = new FormData(form)
  const starting = startingAnswers(fields)
  return Object.fromEntries(
    fields.map((f) => [
      f.id,
      form.elements.namedItem(f.key) ? data.getAll(f.key).flatMap((v) => (typeof v === 'string' ? (v ? [v] : []) : v.size ? [v.name] : [])) : starting[f.id],
    ]),
  )
}

/**
 * The guided questions in order, with only the fields that are showing now. Fields nobody wrote a
 * question for are asked last, by their label.
 */
export function guidedSteps(form: Pick<FormConfig, 'fields' | 'guided'>, answers: Answers): (Omit<GuidedStep, 'fields'> & { fields: FormField[] })[] {
  const shown = new Map(visibleFields(form.fields, answers).filter((f) => f.type !== 'hidden').map((f) => [f.id, f]))
  const listed = new Set(form.guided.steps.flatMap((s) => s.fields))
  const extra = form.fields.filter((f) => !listed.has(f.id)).map((f) => ({ fields: [f.id], question: '', hint: '' }))
  return [...form.guided.steps, ...extra].flatMap((step) => {
    const fields = step.fields.flatMap((id) => shown.get(id) ?? [])
    return fields.length ? [{ ...step, question: step.question || fields[0].label, fields }] : []
  })
}

/** Puts the visitor's first name into a question. Without one, the words around {name} go too. */
export function withName(text: string, name: string) {
  if (name) return text.replaceAll('{name}', name)
  return text
    .replace(/[^.?!]*\{name\}[^.?!]*\.\s*/g, '')
    .replace(/,?\s*\{name\}/g, '')
    .trim()
}

export const firstName = (fields: FormField[], answers: Answers) => {
  const field = ['name', 'full_name', 'contact'].map((key) => fields.find((f) => f.key === key)).find(Boolean)
  return (field && answers[field.id]?.[0]?.trim().split(/\s+/)[0]) || ''
}

const AUTOCOMPLETE: Record<string, string> = { name: 'name', full_name: 'name', contact: 'name', company: 'organization' }

/** The browser's own checks for a text-like field. The API checks every answer again. */
export function inputProps(field: FormField) {
  const { min_length, max_length, min, max } = field.validation
  const text = field.type === 'text' || field.type === 'textarea'
  return {
    type: field.type === 'phone' ? 'tel' : field.type,
    autoComplete: AUTOCOMPLETE[field.key] ?? (field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : undefined),
    minLength: text ? min_length : undefined,
    maxLength: field.type === 'textarea' ? (max_length ?? 5000) : field.type === 'date' || field.type === 'number' ? undefined : (max_length ?? 300),
    min: field.type === 'number' ? min : undefined,
    max: field.type === 'number' ? max : undefined,
    step: field.type === 'number' ? ('any' as const) : undefined,
    inputMode: field.type === 'number' ? ('decimal' as const) : undefined,
    pattern: field.type === 'phone' ? '\\+?[\\d\\s\\(\\).\\-]{7,20}' : undefined,
    title: field.type === 'phone' ? 'A phone number, with 7 to 20 digits.' : undefined,
  }
}

/** Why these files cannot be sent, or an empty string. */
export function fileProblem(field: FormField, files: File[]) {
  const { accept = [], max_files = 1, max_mb = 10 } = field.validation
  if (files.length > max_files) return `Choose ${max_files} ${max_files > 1 ? 'files' : 'file'} or fewer.`
  const wrong = files.find((f) => !accept.some((ext) => f.name.toLowerCase().endsWith(ext)))
  if (wrong) return `“${wrong.name}” is not an accepted file type.`
  const big = files.find((f) => f.size > max_mb * 1024 * 1024)
  return big ? `“${big.name}” is larger than ${max_mb} MB.` : ''
}
