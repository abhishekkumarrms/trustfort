'use client'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { api } from '@/lib/api'
import type { FieldDef, ItemRow, Paged } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Frame } from '../text-field'
import { Button } from '../ui/button'
import { Slider, Switch } from '../ui/controls'
import { Input, Select, Textarea } from '../ui/input'

export interface FieldProps<T> {
  def: FieldDef
  value: T
  onChange: (value: T) => void
  onBlur?: () => void
  error?: string
  disabled?: boolean
}

/* ---------- Text ---------- */
const TYPES: Record<string, string> = { email: 'email', date: 'date' }

export function TextInput({ def, value, onChange, onBlur, error, disabled }: FieldProps<string | null>) {
  const id = useId()
  const shared = {
    id,
    value: value ?? '',
    onBlur,
    disabled,
    'aria-invalid': Boolean(error),
    'aria-describedby': `${id}-note`,
    'aria-required': def.required,
  }
  const long = def.kind === 'textarea' || def.kind === 'lines'
  const near = def.max && (value?.length ?? 0) > def.max * 0.8 ? `${value?.length} of ${def.max} characters` : undefined
  return (
    <Frame id={id} label={def.label} help={near ?? def.help} error={error} required={def.required}>
      {long ? (
        <Textarea {...shared} className={def.kind === 'lines' ? 'min-h-16' : undefined} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input {...shared} type={TYPES[def.kind] ?? 'text'} onChange={(e) => onChange(def.kind === 'date' ? e.target.value || null : e.target.value)} />
      )}
    </Frame>
  )
}

export function NumberInput({ def, value, onChange, onBlur, error, disabled }: FieldProps<number | null>) {
  const id = useId()
  return (
    <Frame id={id} label={def.label} help={def.help} error={error} required={def.required}>
      <Input
        id={id}
        type="number"
        min={def.min}
        max={def.max}
        step={def.step ?? 1}
        value={value ?? ''}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-note`}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.valueAsNumber)}
      />
    </Frame>
  )
}

/** A slider with its number beside it, so exact values can be typed. */
export function SliderInput({ def, value, onChange, unit, format }: FieldProps<number | null> & { unit?: string; format?: (n: number) => string }) {
  const id = useId()
  const { min = 0, max = 100, step = 1 } = def
  const current = value ?? (def.default as number)
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {def.label}
        </label>
        <span className="flex items-center gap-1 text-sm text-muted">
          {format && <span>{format(current)}</span>}
          <input
            id={id}
            type="number"
            min={min}
            max={max}
            step={step}
            value={current}
            onChange={(e) => {
              if (Number.isFinite(e.target.valueAsNumber)) onChange(Math.min(max, Math.max(min, e.target.valueAsNumber)))
            }}
            className="w-16 rounded-sm border border-transparent bg-transparent px-1 text-right text-ink tabular-nums hover:border-line focus:border-ink focus:outline-none"
          />
          {unit}
        </span>
      </div>
      <Slider aria-label={def.label} min={min} max={max} step={step} value={[current]} onValueChange={([n]) => onChange(Math.round(n * 1000) / 1000)} />
    </div>
  )
}

export function SelectInput({ def, value, onChange, onBlur, error, disabled }: FieldProps<string>) {
  const id = useId()
  return (
    <Frame id={id} label={def.label} help={def.help} error={error} required={def.required}>
      <Select id={id} value={value} disabled={disabled} onBlur={onBlur} aria-describedby={`${id}-note`} onChange={(e) => onChange(e.target.value)}>
        {def.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Frame>
  )
}

export function SwitchInput({ def, value, onChange, error, disabled }: FieldProps<boolean>) {
  const id = useId()
  return (
    <div className="flex items-center justify-between gap-6 py-1">
      <label htmlFor={id}>
        <span className="block text-sm font-semibold">{def.label}</span>
        {(error || def.help) && <span className={cn('text-sm', error ? 'font-medium text-brand' : 'text-muted')}>{error ?? def.help}</span>}
      </label>
      <Switch id={id} checked={value} onCheckedChange={onChange} disabled={disabled} />
    </div>
  )
}

/* ---------- Short lists of text ---------- */
export function StringsInput({ def, value, onChange, error }: FieldProps<string[]>) {
  const id = useId()
  const box = useRef<HTMLUListElement>(null)
  const noun = def.item_label ?? 'item'
  const full = def.max !== undefined && value.length >= def.max
  const move = (from: number, to: number) => {
    const next = [...value]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  const add = () => {
    onChange([...value, ''])
    requestAnimationFrame(() => box.current?.querySelector<HTMLInputElement>('li:last-child input')?.focus())
  }
  return (
    <Frame id={id} group label={def.label} help={def.help} error={error} required={def.required}>
      <ul ref={box} className="space-y-2">
        {value.map((text, i) => (
          <li key={i} className="flex items-center gap-1">
            <Input
              aria-label={`${def.label} ${i + 1}`}
              value={text}
              onChange={(e) => onChange(value.map((v, n) => (n === i ? e.target.value : v)))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                if (!full) add()
              }}
            />
            <Button variant="ghost" size="icon" aria-label={`Move ${noun} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
              <ArrowUp />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Move ${noun} ${i + 1} down`} disabled={i === value.length - 1} onClick={() => move(i, i + 1)}>
              <ArrowDown />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`Remove ${noun} ${i + 1}`} onClick={() => onChange(value.filter((_, n) => n !== i))}>
              <X />
            </Button>
          </li>
        ))}
      </ul>
      {!full && (
        <Button variant="outline" size="sm" className="mt-3" onClick={add}>
          <Plus /> Add {noun}
        </Button>
      )}
    </Frame>
  )
}

/* ---------- Links to other records ---------- */
export const useChoices = (resource: string) =>
  useQuery({
    queryKey: ['content', resource, 'choices'],
    queryFn: () => api<Paged<ItemRow>>(`/${resource}?size=200`).then((r) => r.items),
  })

export function RefInput({ def, value, onChange, onBlur, error, disabled }: FieldProps<string | null>) {
  const id = useId()
  const { data } = useChoices(def.resource!)
  return (
    <Frame id={id} label={def.label} help={def.help} error={error} required={def.required}>
      <Select id={id} value={value ?? ''} disabled={disabled || !data} onBlur={onBlur} aria-describedby={`${id}-note`} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">None</option>
        {data?.map((item) => (
          <option key={item.id} value={item.id}>
            {item.title}
          </option>
        ))}
      </Select>
    </Frame>
  )
}

export function RefsInput({ def, value, onChange, error }: FieldProps<string[]>) {
  const id = useId()
  const { data } = useChoices(def.resource!)
  return (
    <Frame id={id} group label={def.label} help={def.help} error={error} required={def.required}>
      <div className="flex flex-wrap gap-2">
        {data?.map((item) => {
          const on = value.includes(item.id)
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== item.id) : [...value, item.id])}
              className={cn('rounded-sm border px-3 py-1.5 text-sm font-medium transition-colors', on ? 'border-ink bg-ink text-white' : 'border-ink/15 hover:border-ink')}
            >
              {item.title}
            </button>
          )
        })}
        {data?.length === 0 && <p className="text-sm text-muted">Nothing to choose from yet.</p>}
      </div>
    </Frame>
  )
}
