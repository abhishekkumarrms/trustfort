'use client'
import { Plus, X } from 'lucide-react'
import { useId } from 'react'
import type { FieldType, FormField, Rule, RuleOp } from '@/shared/forms/logic'
import { NumberInput, StringsInput, SwitchInput } from '../fields/inputs'
import { Frame, TextField } from '../text-field'
import { Button } from '../ui/button'
import { Input, Select } from '../ui/input'
import { hasOptions, OPS, SOURCES, startingRules, TYPES, type FormDetail } from './types'

interface Props {
  field: FormField
  /** Every field of the form, for conditions. */
  all: FormField[]
  limits: FormDetail['limits']
  error: (name: string) => string | undefined
  onChange: (patch: Partial<FormField>) => void
}

/** Everything that can be set for one field. The rules offered depend on its type. */
export function FieldSettings({ field, all, limits, error, onChange }: Props) {
  const type = useId()
  const { validation: rules } = field
  const set = (patch: FormField['validation']) =>
    onChange({ validation: Object.fromEntries(Object.entries({ ...rules, ...patch }).filter(([, v]) => v !== null && v !== undefined)) as FormField['validation'] })
  const number = (name: keyof FormField['validation'], label: string, extra: object = {}) => (
    <NumberInput def={{ name, label, kind: 'number', default: null, ...extra }} value={(rules[name] as number | undefined) ?? null} onChange={(v) => set({ [name]: v ?? undefined })} />
  )
  const changeType = (next: FieldType) => {
    const keep = hasOptions(next) && hasOptions(field.type)
    onChange({ type: next, validation: startingRules(next), options: hasOptions(next) ? (keep ? field.options : ['', '']) : [], default: keep ? field.default : '' })
  }
  const typed = !hasOptions(field.type) && !['file', 'hidden', 'date'].includes(field.type)

  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <TextField label="Label" value={field.label} maxLength={120} error={error('label')} onChange={(e) => onChange({ label: e.target.value })} />
      <Frame id={type} label="Type" error={error('type')}>
        <Select id={type} value={field.type} onChange={(e) => changeType(e.target.value as FieldType)}>
          {Object.entries(TYPES).map(([value, t]) => (
            <option key={value} value={value}>
              {t.label}
            </option>
          ))}
        </Select>
      </Frame>

      {hasOptions(field.type) && (
        <div className="sm:col-span-2">
          <StringsInput
            def={{ name: 'options', label: 'Options', kind: 'strings', default: [], max: 60, item_label: 'option' }}
            value={field.options}
            error={error('options')}
            onChange={(options) => onChange({ options, default: options.includes(field.default) ? field.default : '' })}
          />
        </div>
      )}

      {field.type === 'hidden' ? (
        <Choice label="Records" value={rules.source ?? 'fixed'} options={SOURCES} error={error('validation')} onChange={(source) => set({ source })} />
      ) : (
        <>
          {(typed || field.type === 'select') && (
            <TextField label={field.type === 'select' ? 'Text before a choice is made' : 'Placeholder'} value={field.placeholder} maxLength={160} error={error('placeholder')} onChange={(e) => onChange({ placeholder: e.target.value })} />
          )}
          <TextField label="Help text" value={field.help} maxLength={300} error={error('help')} onChange={(e) => onChange({ help: e.target.value })} />
        </>
      )}

      {field.type !== 'file' && (field.type !== 'hidden' || (rules.source ?? 'fixed') === 'fixed') &&
        (hasOptions(field.type) ? (
          <Choice
            label="Chosen at the start"
            value={field.default}
            options={Object.fromEntries([['', 'Nothing'], ...field.options.filter(Boolean).map((o) => [o, o])])}
            error={error('default')}
            onChange={(value) => onChange({ default: value })}
          />
        ) : (
          <TextField
            label={field.type === 'hidden' ? 'Value' : 'Default value'}
            type={field.type === 'date' ? 'date' : 'text'}
            value={field.default}
            maxLength={300}
            error={error('default')}
            onChange={(e) => onChange({ default: e.target.value })}
          />
        ))}

      {(field.type === 'text' || field.type === 'textarea') && (
        <>
          {number('min_length', 'Fewest characters', { min: 0 })}
          {number('max_length', 'Most characters', { min: 1, max: field.type === 'textarea' ? 5000 : 300 })}
        </>
      )}
      {field.type === 'number' && (
        <>
          {number('min', 'Smallest number', { step: 'any' })}
          {number('max', 'Largest number', { step: 'any' })}
        </>
      )}
      {field.type === 'file' && (
        <>
          <Frame id={`${type}-files`} group label="Accepted files" error={error('validation')} help="Each upload is opened and checked, and kept private." className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {limits.files.map((ext) => {
                const on = rules.accept?.includes(ext) ?? false
                return (
                  <button
                    key={ext}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ accept: on ? rules.accept!.filter((e) => e !== ext) : [...(rules.accept ?? []), ext] })}
                    className={`rounded-sm border px-3 py-1.5 text-sm font-medium transition-colors ${on ? 'border-ink bg-ink text-white' : 'border-ink/15 hover:border-ink'}`}
                  >
                    {ext.slice(1).toUpperCase()}
                  </button>
                )
              })}
            </div>
          </Frame>
          {number('max_files', 'Most files', { min: 1, max: limits.max_files })}
          {number('max_mb', 'Largest file, in MB', { min: 1, max: limits.max_mb })}
        </>
      )}
      {error('validation') && field.type !== 'file' && field.type !== 'hidden' && (
        <p role="alert" className="text-sm font-medium text-brand sm:col-span-2">
          {error('validation')}
        </p>
      )}

      {field.type !== 'hidden' && (
        <>
          <div className="sm:col-span-2">
            <SwitchInput def={{ name: 'required', label: 'Required', kind: 'bool', default: false }} value={field.required} onChange={(required) => onChange({ required })} />
          </div>
          <Condition field={field} all={all} error={error('condition')} onChange={(condition) => onChange({ condition })} />
        </>
      )}
      <details className="sm:col-span-2" open={Boolean(error('key')) || undefined}>
        <summary className="cursor-pointer text-sm font-semibold text-muted hover:text-ink">Stored name</summary>
        <div className="mt-3 max-w-sm">
          <TextField
            label="Name"
            value={field.key}
            maxLength={40}
            error={error('key')}
            help="Answers are stored under this name. Visitors never see it. Enquiries already received keep the old one."
            onChange={(e) => onChange({ key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
          />
        </div>
      </details>
    </div>
  )
}

function Choice({ label, value, options, error, onChange }: { label: string; value: string; options: Record<string, string>; error?: string; onChange: (v: string) => void }) {
  const id = useId()
  return (
    <Frame id={id} label={label} error={error}>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {Object.entries(options).map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </Select>
    </Frame>
  )
}

/** "Show this field when Event type is Exhibition." Only questions asked earlier can decide. */
function Condition({ field, all, error, onChange }: { field: FormField; all: FormField[]; error?: string; onChange: (condition: FormField['condition']) => void }) {
  const id = useId()
  const at = all.findIndex((f) => f.id === field.id)
  const earlier = all.slice(0, at).filter((f) => f.enabled && f.type !== 'file' && f.type !== 'hidden')
  const { match = 'all', rules = [] } = field.condition ?? {}
  const set = (next: Rule[], how = match) => onChange(next.length ? { match: how, rules: next } : null)
  const edit = (i: number, patch: Partial<Rule>) => set(rules.map((r, n) => (n === i ? { ...r, ...patch } : r)))
  const add = () => {
    const last = earlier.at(-1)!
    set([...rules, { field: last.id, op: 'is', value: last.options[0] ?? '' }])
  }
  return (
    <Frame id={id} group label="When to show it" error={error} help={rules.length ? undefined : earlier.length ? 'Always shown.' : 'Always shown. Fields above this one can decide when it appears.'} className="sm:col-span-2">
      <div className="space-y-3">
        {rules.map((rule, i) => {
          const source = all.find((f) => f.id === rule.field)
          const choices = source && hasOptions(source.type) ? source.options.filter(Boolean) : null
          const missing = !earlier.some((f) => f.id === rule.field)
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              {i === 0 ? (
                <span className="w-20 text-sm text-muted">Show when</span>
              ) : (
                <Select aria-label="All or any" className="w-20" value={match} onChange={(e) => set(rules, e.target.value as 'all' | 'any')}>
                  <option value="all">and</option>
                  <option value="any">or</option>
                </Select>
              )}
              <Select
                aria-label="Field"
                className="w-auto max-w-56 flex-1"
                value={rule.field}
                onChange={(e) => edit(i, { field: e.target.value, value: all.find((f) => f.id === e.target.value)?.options[0] ?? '' })}
              >
                {missing && <option value={rule.field}>{source ? `${source.label} (not available)` : 'Removed field'}</option>}
                {earlier.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label || TYPES[f.type].label}
                  </option>
                ))}
              </Select>
              <Select aria-label="Comparison" className="w-auto" value={rule.op} onChange={(e) => edit(i, { op: e.target.value as RuleOp })}>
                {Object.entries(OPS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              {rule.op !== 'filled' && rule.op !== 'empty' &&
                (choices && rule.op !== 'contains' ? (
                  <Select aria-label="Value" className="w-auto max-w-56 flex-1" value={rule.value} onChange={(e) => edit(i, { value: e.target.value })}>
                    {!choices.includes(rule.value) && <option value={rule.value}>{rule.value ? `${rule.value} (removed)` : 'Choose'}</option>}
                    {choices.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </Select>
                ) : (
                  <Input aria-label="Value" className="max-w-56 flex-1" value={rule.value} onChange={(e) => edit(i, { value: e.target.value })} />
                ))}
              <Button variant="ghost" size="icon" aria-label={`Remove condition ${i + 1}`} onClick={() => set(rules.filter((_, n) => n !== i))}>
                <X />
              </Button>
            </div>
          )
        })}
        {earlier.length > 0 && rules.length < 5 && (
          <Button variant="outline" size="sm" onClick={add}>
            <Plus /> Add condition
          </Button>
        )}
      </div>
    </Frame>
  )
}
