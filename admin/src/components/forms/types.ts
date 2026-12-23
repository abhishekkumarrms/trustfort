import {
  AlignLeft, AtSign, Calendar, CheckSquare, ChevronDownSquare, CircleDot, EyeOff, Hash, Link2, Paperclip, Phone, Type, type LucideIcon,
} from 'lucide-react'
import type { FieldType, FormConfig, FormField, RuleOp } from '@/shared/forms/logic'

export interface FormRow {
  id: string
  slug: string
  name: string
  fields: number
  enquiries: number
  is_active: boolean
  is_live: boolean
  has_changes: boolean
  published_version: number
  published_at: string | null
}

export type FormDraft = Omit<FormConfig, 'slug' | 'version'>

export interface FormDetail extends Omit<FormRow, 'fields'> {
  data: FormDraft
  version: number
  can_edit: boolean
  can_publish: boolean
  limits: { files: string[]; max_files: number; max_mb: number; max_fields: number }
}

export const TYPES: Record<FieldType, { label: string; icon: LucideIcon }> = {
  text: { label: 'Short text', icon: Type },
  textarea: { label: 'Long text', icon: AlignLeft },
  email: { label: 'Email', icon: AtSign },
  phone: { label: 'Phone', icon: Phone },
  number: { label: 'Number', icon: Hash },
  select: { label: 'Dropdown', icon: ChevronDownSquare },
  radio: { label: 'One choice', icon: CircleDot },
  checkbox: { label: 'Several choices', icon: CheckSquare },
  date: { label: 'Date', icon: Calendar },
  file: { label: 'File upload', icon: Paperclip },
  url: { label: 'Web address', icon: Link2 },
  hidden: { label: 'Hidden', icon: EyeOff },
}

export const OPS: Record<RuleOp, string> = { is: 'is', is_not: 'is not', contains: 'contains', filled: 'is answered', empty: 'is not answered' }

export const SOURCES: Record<string, string> = {
  fixed: 'A fixed value',
  page: 'The page the form was sent from',
  referrer: 'The site the visitor came from',
  utm_source: 'Campaign source (utm_source)',
  utm_medium: 'Campaign medium (utm_medium)',
  utm_campaign: 'Campaign name (utm_campaign)',
}

export const hasOptions = (type: FieldType) => type === 'select' || type === 'radio' || type === 'checkbox'

/** The starting rules of a type, so switching types never leaves rules that do not belong. */
export const startingRules = (type: FieldType): FormField['validation'] =>
  type === 'file' ? { accept: ['.pdf', '.jpg', '.jpeg', '.png'], max_files: 1, max_mb: 10 } : type === 'hidden' ? { source: 'fixed' } : {}

export function newField(type: FieldType, used: FormField[]): FormField {
  const label = type === 'email' || type === 'phone' ? TYPES[type].label : ''
  return {
    id: crypto.randomUUID(),
    key: freeKey(label, used),
    type,
    label,
    placeholder: '',
    help: '',
    required: false,
    enabled: true,
    default: '',
    validation: startingRules(type),
    options: hasOptions(type) ? ['', ''] : [],
    condition: null,
  }
}

const SYSTEM = new Set(['consent', 'source', 'elapsed_ms', 'fax_number', 'form_version'])

/** A name for storing answers, made from the label and not used by another field. */
export function freeKey(label: string, others: FormField[]) {
  const base =
    label
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^[^a-z]+|_+$/g, '')
      .slice(0, 36) || 'field'
  const used = new Set(others.map((f) => f.key))
  let key = base
  for (let n = 2; used.has(key) || SYSTEM.has(key); n++) key = `${base}_${n}`
  return key
}

/** The same field again, right after the original. */
export const copyField = (field: FormField, all: FormField[]): FormField => ({
  ...structuredClone(field),
  id: crypto.randomUUID(),
  label: `${field.label} copy`.slice(0, 120),
  key: freeKey(`${field.label} copy`, all),
})
