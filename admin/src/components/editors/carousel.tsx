'use client'
import { useQueries } from '@tanstack/react-query'
import { Plus, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { api } from '@/lib/api'
import { errorAt } from '@/lib/schema'
import type { FieldDef, Media, SectionDetail } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Field, FieldGrid } from '../fields/field-form'
import { SliderInput } from '../fields/inputs'
import { Sortable, SortableItem } from '../fields/sortable'
import { MediaPicker } from '../media/picker'
import { Thumb } from '../media/thumb'
import { mediaUrl, useMedia } from '../media/use-media'
import { Slideshow, type SlideshowProps } from '../slideshow'
import { Button } from '../ui/button'

interface Row {
  image: string | null
  alt: string
}
interface CarouselData {
  heading: string
  images: Row[]
  start_index: number
  duration_ms: number
  transition: SlideshowProps['transition']
  transition_ms: number
  autoplay: boolean
  manual: boolean
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

export function CarouselEditor({ section }: { section: SectionDetail }) {
  const { control, setValue, formState } = useFormContext()
  const { fields, append, remove, move, update } = useFieldArray({ control, name: 'images', keyName: '_key' })
  const data = useWatch({ control }) as unknown as CarouselData
  // null: adding; a number: replacing that photograph
  const [picking, setPicking] = useState<{ at: number | null } | null>(null)
  const def = (name: string) => section.fields.find((f) => f.name === name) as FieldDef
  const set = (name: string, value: unknown) => setValue(name, value, { shouldDirty: true })
  const max = def('images').max ?? 5
  const left = max - fields.length
  const error = errorAt(formState.errors, 'images')

  // the starting photograph stays the same picture when the order changes
  const reorder = (from: number, to: number) => {
    const order = fields.map((_, i) => i)
    order.splice(to, 0, ...order.splice(from, 1))
    move(from, to)
    set('start_index', Math.max(0, order.indexOf(data.start_index)))
  }
  const drop = (i: number) => {
    remove(i)
    if (data.start_index === i) set('start_index', 0)
    else if (data.start_index > i) set('start_index', data.start_index - 1)
  }
  const choose = (files: Media[]) => {
    if (picking?.at != null) update(picking.at, { image: files[0].id, alt: files[0].alt })
    else append(files.map((m) => ({ image: m.id, alt: m.alt })))
  }

  return (
    <div className="grid gap-x-12 gap-y-12 xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="min-w-0 space-y-12">
        <Preview data={data} />
        <section>
          <div className="mb-5 flex items-end justify-between gap-4 border-b border-ink pb-3">
            <h2 className="text-2xl">Photographs</h2>
            <span className="text-sm text-muted">
              {fields.length} of {max}
            </span>
          </div>
          <Sortable ids={fields.map((f) => f._key)} onMove={reorder}>
            <ol className="divide-y divide-line">
              {fields.map((row, i) => (
                <SortableItem key={row._key} id={row._key} label={`photograph ${i + 1}`} className="flex flex-wrap items-start gap-3 py-4">
                  {(handle) => (
                    <>
                      {handle}
                      <button type="button" aria-label={`Replace photograph ${i + 1}`} onClick={() => setPicking({ at: i })} className="w-32 shrink-0">
                        <RowThumb id={data.images?.[i]?.image} />
                      </button>
                      <div className="min-w-48 flex-1">
                        <Field def={def('images').fields!.find((f) => f.name === 'alt')!} name={`images.${i}.alt`} />
                      </div>
                      <div className="flex">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-pressed={data.start_index === i}
                          onClick={() => set('start_index', i)}
                          className={cn(data.start_index !== i && 'text-muted')}
                        >
                          <Star className={cn(data.start_index === i && 'fill-brand text-brand')} />
                          {data.start_index === i ? 'Shown first' : 'Show first'}
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Remove photograph ${i + 1}`} onClick={() => drop(i)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </>
                  )}
                </SortableItem>
              ))}
            </ol>
          </Sortable>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-brand">
              {error}
            </p>
          )}
          {left > 0 && (
            <Button variant="outline" className="mt-4" onClick={() => setPicking({ at: null })}>
              <Plus /> Add photographs
            </Button>
          )}
        </section>
        <section>
          <h2 className="mb-6 border-b border-ink pb-3 text-2xl">Text</h2>
          <FieldGrid fields={[def('heading'), def('text')]} />
        </section>
      </div>
      <section>
        <h2 className="mb-6 border-b border-ink pb-3 text-2xl">Playback</h2>
        <div className="space-y-6">
          <Field def={def('transition')} name="transition" />
          <SliderInput def={{ ...def('duration_ms'), step: 100 }} value={data.duration_ms} onChange={(v) => set('duration_ms', v)} unit="ms" format={seconds} />
          <SliderInput def={{ ...def('transition_ms'), step: 50 }} value={data.transition_ms} onChange={(v) => set('transition_ms', v)} unit="ms" format={seconds} />
          <Field def={def('autoplay')} name="autoplay" />
          <Field def={def('manual')} name="manual" />
        </div>
      </section>
      <MediaPicker open={Boolean(picking)} onOpenChange={(open) => !open && setPicking(null)} kinds={['image']} max={picking?.at == null ? Math.max(left, 1) : 1} onChoose={choose} />
    </div>
  )
}

function RowThumb({ id }: { id?: string | null }) {
  const { data } = useMedia(id)
  return <Thumb media={data} className="aspect-video" />
}

function Preview({ data }: { data: CarouselData }) {
  const ids = (data.images ?? []).map((r) => r.image).filter(Boolean) as string[]
  const files = useQueries({ queries: ids.map((id) => ({ queryKey: ['media', 'item', id], queryFn: () => api<Media>(`/media/${id}`) })) })
  const slides = files.flatMap((f) => (f.data && mediaUrl(f.data) ? [{ src: mediaUrl(f.data)!, alt: f.data.alt }] : []))
  return (
    <div className="relative aspect-video overflow-hidden rounded-sm bg-mist">
      {slides.length ? (
        <Slideshow
          // starts again when the order or the starting photograph changes
          key={`${ids.join()}${data.start_index}${slides.length}`}
          slides={slides}
          label="Preview"
          start={data.start_index}
          duration={data.duration_ms}
          transition={data.transition}
          transitionTime={data.transition_ms}
          autoplay={data.autoplay}
          manual={data.manual}
        />
      ) : (
        <p className="grid size-full place-items-center text-muted">{ids.length ? 'Loading the preview' : 'Add photographs to see the preview.'}</p>
      )}
    </div>
  )
}
