'use client'
import dynamic from 'next/dynamic'
import { Plus, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useController, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { blankItem, errorAt, groupFields } from '@/lib/schema'
import type { Data, FieldDef, Media } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MediaPicker } from '../media/picker'
import { Frame } from '../text-field'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/feedback'
import { type FieldProps, NumberInput, RefInput, RefsInput, SelectInput, StringsInput, SwitchInput, TextInput } from './inputs'
import { type Crop, CropInput, cropSource, KINDS, MediaInput } from './media-inputs'
import { Sortable, SortableItem } from './sortable'

const RichText = dynamic(() => import('./rich-text').then((m) => m.RichText), { ssr: false, loading: () => <Skeleton className="h-96" /> })

/** Draws every field the API describes, in its groups. */
export function FieldForm({ fields, prefix = '' }: { fields: FieldDef[]; prefix?: string }) {
  return (
    <div className="space-y-12">
      {groupFields(fields).map((g) => (
        <section key={g.name}>
          {g.name && <h2 className="mb-6 border-b border-ink pb-3 text-2xl">{g.name}</h2>}
          <FieldGrid fields={g.fields} prefix={prefix} />
        </section>
      ))}
    </div>
  )
}

export function FieldGrid({ fields, prefix = '' }: { fields: FieldDef[]; prefix?: string }) {
  return (
    // two columns when the form itself has room for them, whatever the width of the screen
    <div className="@container">
      <div className="grid gap-x-6 gap-y-6 @md:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className={cn('min-w-0', !f.half && '@md:col-span-2')}>
            <Field def={f} name={prefix + f.name} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function Field({ def, name }: { def: FieldDef; name: string }) {
  if (def.kind === 'list') return <ListField def={def} name={name} />
  return <SingleField def={def} name={name} />
}

function SingleField({ def, name }: { def: FieldDef; name: string }) {
  const { field, fieldState } = useController({ name })
  // a list of plain text can carry an error on one entry
  const error = fieldState.error?.message ?? (Array.isArray(fieldState.error) ? fieldState.error.find(Boolean)?.message : undefined)
  // each input reads the kind of value its own field type stores
  const props = { def, value: field.value as never, onChange: field.onChange, onBlur: field.onBlur, error }
  switch (def.kind) {
    case 'bool':
      return <SwitchInput {...props} />
    case 'number':
      return <NumberInput {...props} />
    case 'select':
      return <SelectInput {...props} />
    case 'strings':
      return <StringsInput {...props} />
    case 'ref':
      return <RefInput {...props} />
    case 'refs':
      return <RefsInput {...props} />
    case 'richtext':
      return <RichText {...props} />
    case 'image':
    case 'video':
    case 'document':
    case 'media':
      return <MediaInput {...props} />
    case 'crop':
      return <CropField name={name} {...props} />
    default:
      return <TextInput {...props} />
  }
}

function CropField({ name, ...props }: FieldProps<Crop | null> & { name: string }) {
  const source = cropSource({ ...props.def, name })
  const mediaId = useWatch({ name: source }) as string | null
  return <CropInput {...props} mediaId={mediaId} />
}

function ListField({ def, name }: { def: FieldDef; name: string }) {
  const id = useId()
  const { control, formState } = useFormContext()
  const { fields: rows, append, remove, move } = useFieldArray({ control, name, keyName: '_key' })
  const [picking, setPicking] = useState(false)
  const inner = def.fields ?? []
  const noun = def.item_label ?? 'item'
  const left = (def.max ?? 100) - rows.length
  // a list of pictures is quicker to fill by choosing several at once
  const media = inner.find((f) => f.kind in KINDS && f.required)

  const addMedia = (files: Media[]) =>
    append(files.map((m) => ({ ...blankItem(inner), [media!.name]: m.id, ...(inner.some((f) => f.name === 'alt') && { alt: m.alt }) })))

  return (
    <Frame id={id} group label={def.label} help={def.help} error={errorAt(formState.errors, name)} required={def.required}>
      <Sortable ids={rows.map((r) => r._key)} onMove={move}>
        <ol className="space-y-3">
          {rows.map((row, i) => (
            <SortableItem key={row._key} id={row._key} label={`${noun} ${i + 1}`} className="flex items-start gap-2 rounded-sm border border-line p-4 pl-2">
              {(handle) => (
                <>
                  {handle}
                  <div className="min-w-0 flex-1">
                    <FieldGrid fields={inner} prefix={`${name}.${i}.`} />
                  </div>
                  <Button variant="ghost" size="icon" aria-label={`Remove ${noun} ${i + 1}`} onClick={() => remove(i)}>
                    <Trash2 />
                  </Button>
                </>
              )}
            </SortableItem>
          ))}
        </ol>
      </Sortable>
      {left > 0 && (
        <Button variant="outline" size="sm" className={cn(rows.length > 0 && 'mt-3')} onClick={() => (media ? setPicking(true) : append(blankItem(inner) as Data))}>
          <Plus /> Add {media ? (left > 1 ? `${noun}s` : noun) : noun}
        </Button>
      )}
      {media && <MediaPicker open={picking} onOpenChange={setPicking} kinds={KINDS[media.kind]} max={left} onChoose={addMedia} />}
    </Frame>
  )
}
