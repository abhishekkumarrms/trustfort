import { z, type ZodType } from 'zod'
import { get, type FieldErrors } from 'react-hook-form'
import type { Data, FieldDef } from './types'

const REQUIRED = 'This field is required.'
const LINK = /^(\/(?!\/)\S*|#\S+|https?:\/\/\S+|mailto:\S+|tel:\S+)$/
const blankText = (html: string) => !/<(img|iframe|video)\b/.test(html) && !html.replace(/<[^>]*>|&nbsp;/g, '').trim()

/** The same rules as the API. `strict` adds what publishing needs. */
function fieldSchema(f: FieldDef, strict: boolean): ZodType {
  const must = strict && f.required
  switch (f.kind) {
    case 'bool':
      return z.boolean()
    case 'number': {
      let n = z.number({ error: 'Enter a number.' })
      const range =
        f.min !== undefined && f.max !== undefined
          ? `Enter a number from ${f.min} to ${f.max}.`
          : f.min !== undefined
            ? `Enter ${f.min} or more.`
            : `Enter ${f.max} or less.`
      if (f.min !== undefined) n = n.min(f.min, range)
      if (f.max !== undefined) n = n.max(f.max, range)
      return must ? n : n.nullable()
    }
    case 'image':
    case 'video':
    case 'document':
    case 'media':
      return must ? z.string({ error: 'Choose a file.' }) : z.string().nullable()
    case 'ref':
      return must ? z.string({ error: 'Choose an item.' }) : z.string().nullable()
    case 'date':
      return must ? z.string({ error: REQUIRED }).min(1, REQUIRED) : z.string().nullable()
    case 'crop':
      return z.object({ zoom: z.number(), x: z.number(), y: z.number() }).nullable()
    case 'refs':
      return z.array(z.string()).max(f.max ?? 100, `Choose ${f.max} or fewer.`)
    case 'strings':
    case 'list': {
      const noun = f.item_label ?? 'item'
      const entry = f.kind === 'strings' ? z.string() : buildSchema(f.fields ?? [], strict)
      let list = z.array(entry).max(f.max ?? 100, `Add ${f.max} or fewer.`)
      const least = Math.max(f.min ?? 0, f.required ? 1 : 0)
      if (strict && least) list = list.min(least, `Add at least ${least} ${noun}${least > 1 ? 's' : ''}.`)
      return list
    }
    case 'richtext':
      return z.string().refine((v) => !must || !blankText(v), REQUIRED)
    default: {
      let s = z.string()
      if (f.max !== undefined) s = s.max(f.max, `Use ${f.max} characters or fewer.`)
      return s.superRefine((value, ctx) => {
        const v = value.trim()
        const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
        if (!v) return void (must && issue(REQUIRED))
        if (f.kind === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) issue('Enter a valid email address.')
        if (f.kind === 'url' && !/^https?:\/\/\S+$/.test(v)) issue('Enter a full web address, starting with https://')
        if (f.kind === 'link' && !LINK.test(v)) issue('Enter a page path such as /contact, or a full web address.')
        if (f.kind === 'slug' && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v)) issue('Use lowercase letters, numbers and hyphens.')
      })
    }
  }
}

export const buildSchema = (fields: FieldDef[], strict: boolean): ZodType<Data, Data> =>
  z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f, strict)]))) as unknown as ZodType<Data, Data>

export const blankItem = (fields: FieldDef[]): Data =>
  Object.fromEntries(fields.map((f) => [f.name, structuredClone(f.default)]))

/** Fields in order, with neighbours that share a group collected together. */
export function groupFields(fields: FieldDef[]) {
  const groups: { name: string; fields: FieldDef[] }[] = []
  for (const f of fields) {
    const name = f.group ?? ''
    const found = groups.find((g) => g.name === name)
    if (found) found.fields.push(f)
    else groups.push({ name, fields: [f] })
  }
  return groups
}

/** The message for a path, including one that belongs to a whole list. */
export function errorAt(errors: FieldErrors, path: string): string | undefined {
  const found = get(errors, path) as { message?: string; root?: { message?: string } } | undefined
  return found?.message ?? found?.root?.message
}
