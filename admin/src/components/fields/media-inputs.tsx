'use client'
import { useId, useState } from 'react'
import type { FieldDef } from '@/lib/types'
import { cn } from '@/lib/utils'
import { MediaPicker } from '../media/picker'
import { Thumb } from '../media/thumb'
import { isArtwork, isBusy, mediaUrl, useMedia, type MediaKind } from '../media/use-media'
import { Frame } from '../text-field'
import { Button } from '../ui/button'
import { Slider } from '../ui/controls'
import type { FieldProps } from './inputs'

export const KINDS: Record<string, MediaKind[]> = { image: ['image'], video: ['video'], document: ['document'], media: ['image', 'video'] }

export function MediaInput({ def, value, onChange, error, className }: FieldProps<string | null> & { className?: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const { data } = useMedia(value)
  const media = value ? data : null
  return (
    <Frame id={id} group label={def.label} help={def.help} error={error} required={def.required} className={className}>
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => setOpen(true)} aria-label={`${value ? 'Change' : 'Choose'} ${def.label.toLowerCase()}`} className="w-36 shrink-0">
          <Thumb media={media} contain={isArtwork(media)} className={cn('aspect-[4/3] w-full', !value && 'border border-dashed border-ink/25 hover:border-ink')} />
        </button>
        <div className="min-w-0">
          {media && <p className="truncate text-sm font-medium">{media.filename}</p>}
          {isBusy(media) && <p className="text-sm text-muted">Processing. You can publish once it is ready.</p>}
          {media?.status === 'failed' && <p className="text-sm font-medium text-brand">This video could not be processed.</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              {value ? 'Replace' : 'Choose'}
            </Button>
            {value && (
              <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      <MediaPicker open={open} onOpenChange={setOpen} kinds={KINDS[def.kind]} onChoose={([m]) => onChange(m.id)} />
    </Frame>
  )
}

export interface Crop {
  zoom: number
  x: number
  y: number
}
const CENTRE: Crop = { zoom: 1, x: 50, y: 50 }

/** Same rule as the website: fill the frame, then scale the frame's contents around the focal point. */
export function CropInput({ def, value, onChange, mediaId }: FieldProps<Crop | null> & { mediaId: string | null }) {
  const id = useId()
  const { data } = useMedia(mediaId)
  const url = mediaId && mediaUrl(data)
  const crop = value ?? CENTRE
  const set = (change: Partial<Crop>) => onChange({ ...crop, ...change })
  if (!url) return null
  return (
    <Frame id={id} group label={def.label}>
      <div className="grid gap-5 sm:grid-cols-[14rem_1fr]">
        <div className="aspect-[4/3] overflow-hidden rounded-sm bg-mist">
          <div className="size-full" style={{ transform: `scale(${crop.zoom})`, transformOrigin: `${crop.x}% ${crop.y}%` }}>
            <img src={url} alt="" className="size-full object-cover" style={{ objectPosition: `${crop.x}% ${crop.y}%` }} />
          </div>
        </div>
        <div className="space-y-1 text-sm">
          {(
            [
              ['x', 'Left to right', 0, 100, 1],
              ['y', 'Top to bottom', 0, 100, 1],
              ['zoom', 'Zoom', 1, 3, 0.05],
            ] as const
          ).map(([key, label, min, max, step]) => (
            <div key={key}>
              <p className="font-medium">{label}</p>
              <Slider aria-label={`${def.label}, ${label.toLowerCase()}`} min={min} max={max} step={step} value={[crop[key]]} onValueChange={([n]) => set({ [key]: n })} />
            </div>
          ))}
          <Button variant="link" className="text-sm" disabled={!value} onClick={() => onChange(null)}>
            Centre
          </Button>
        </div>
      </div>
    </Frame>
  )
}

/** The picture a crop field belongs to: "cover_crop" positions "cover". */
export const cropSource = (def: FieldDef) => def.name.replace(/_crop$/, '')
