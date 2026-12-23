'use client'
import { useEffect, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { LOOK_PRESETS, lookFilter, lookTint, overlayOpacity, type HeroLook } from '@/lib/hero-look'
import { groupFields } from '@/lib/schema'
import type { Data, FieldDef, Media, SectionDetail } from '@/lib/types'
import { cn } from '@/lib/utils'
import { FieldGrid } from '../fields/field-form'
import { SliderInput } from '../fields/inputs'
import { isBusy, mediaUrl, useMedia } from '../media/use-media'
import { Button } from '../ui/button'
import { Segmented } from '../ui/tabs'

const SPEEDS = [
  { label: 'Cinematic Slow', rate: 0.5 },
  { label: 'Slow Motion', rate: 0.75 },
  { label: 'Natural', rate: 1 },
  { label: 'Dynamic', rate: 1.25 },
  { label: 'Fast', rate: 1.5 },
]

interface HeroData extends HeroLook {
  heading: string
  subheading: string
  cta_label: string
  link_label: string
  video: string | null
  poster: string | null
  mobile_video: string | null
  mobile_poster: string | null
  position_x: number
  position_y: number
  playback_rate: number
}

export function HeroEditor({ section }: { section: SectionDetail }) {
  const { control, setValue } = useFormContext()
  const data = useWatch({ control }) as unknown as HeroData
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const set = (name: string, value: unknown) => setValue(name, value, { shouldDirty: true })
  const def = (name: string) => section.fields.find((f) => f.name === name) as FieldDef
  const [text, media] = groupFields(section.fields)
  const live = section.published as Data | null

  const poster = useMedia(data.poster).data
  const still = poster?.thumbnail
  const changedVideo = live && (live.video !== data.video || live.mobile_video !== data.mobile_video)

  return (
    <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
      {/* the preview has a column to itself, so it stays in view without ever covering a field */}
      <div className="min-w-0 xl:sticky xl:top-8 xl:self-start">
        <Segmented
          label="Preview size"
          value={device}
          onChange={setDevice}
          options={[
            { value: 'desktop', label: 'Desktop' },
            { value: 'mobile', label: 'Mobile' },
          ]}
          className="mb-3"
        />
        <HeroPreview key={device} data={data} device={device} />
      </div>
      <div className="min-w-0 space-y-12">
        <section>
          <h2 className="mb-5 border-b border-ink pb-3 text-2xl">Look</h2>
          <fieldset className="mb-7">
            <legend className="mb-2 text-sm font-semibold">Visual preset</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-3">
              {def('preset').options?.map((o) => {
                const look = { ...LOOK_PRESETS[o.value], preset: o.value }
                const on = data.preset === o.value
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => Object.entries(look).forEach(([name, value]) => set(name, value))}
                    className="group text-left"
                  >
                    <span className={cn('relative block aspect-video overflow-hidden rounded-sm bg-night outline-2 outline-offset-2', on ? 'outline-ink' : 'outline-transparent group-hover:outline-ink/25')}>
                      {still && <img src={still} alt="" className="size-full object-cover" style={{ filter: lookFilter(look) }} />}
                      <Tint look={look} />
                    </span>
                    <span className={cn('mt-1.5 block text-xs leading-tight', on ? 'font-bold' : 'font-medium text-muted')}>{o.label}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>
          <div className="space-y-3">
            {['brightness', 'contrast', 'saturation', 'temperature', 'exposure', 'overlay'].map((name) => (
              <SliderInput key={name} def={def(name)} value={data[name as keyof HeroData] as number} onChange={(v) => set(name, v)} />
            ))}
          </div>
          <fieldset className="mt-8">
            <legend className="mb-2 text-sm font-semibold">Speed</legend>
            <div className="mb-3 flex flex-wrap gap-2">
              {SPEEDS.map((s) => (
                <button
                  key={s.rate}
                  type="button"
                  aria-pressed={data.playback_rate === s.rate}
                  onClick={() => set('playback_rate', s.rate)}
                  className={cn('rounded-sm border px-3 py-1.5 text-sm font-medium transition-colors', data.playback_rate === s.rate ? 'border-ink bg-ink text-white' : 'border-ink/15 hover:border-ink')}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <SliderInput def={def('playback_rate')} value={data.playback_rate} onChange={(v) => set('playback_rate', v)} unit="×" />
          </fieldset>
        </section>
        <section>
          <h2 className="mb-6 border-b border-ink pb-3 text-2xl">{media.name}</h2>
          <FieldGrid fields={media.fields.filter((f) => !f.name.startsWith('position'))} />
          {changedVideo && (
            <Button
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={() => ['video', 'mobile_video'].forEach((name) => set(name, live[name] ?? null))}
            >
              Use the live video again
            </Button>
          )}
          <div className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {['position_x', 'position_y'].map((name) => (
              <SliderInput key={name} def={def(name)} value={data[name as keyof HeroData] as number} onChange={(v) => set(name, v)} unit="%" />
            ))}
          </div>
        </section>
        <section>
          <h2 className="mb-6 border-b border-ink pb-3 text-2xl">{text.name}</h2>
          <FieldGrid fields={text.fields} />
        </section>
      </div>
    </div>
  )
}

function Tint({ look }: { look: HeroLook }) {
  const tint = lookTint(look)
  return tint && <span className="absolute inset-0" style={{ background: tint, mixBlendMode: 'soft-light' }} />
}

function HeroPreview({ data, device }: { data: HeroData; device: 'desktop' | 'mobile' }) {
  const mobile = device === 'mobile'
  // phones fall back to the desktop files, as on the website
  const video = useMedia((mobile && data.mobile_video) || data.video).data
  const poster = useMedia((mobile && data.mobile_poster) || data.poster).data
  return (
    // as large as fits between the page title and the save bar
    <div className={cn('@container relative overflow-hidden rounded-sm bg-night text-white', mobile ? 'mx-auto aspect-[9/17]' : 'aspect-video')} style={{ width: `min(100%, max(${mobile ? '11rem' : '18rem'}, (100dvh - 22rem) * ${mobile ? 9 / 17 : 16 / 9}))` }}>
      <Footage video={video} poster={poster} data={data} profile={mobile ? 'mobile' : 'desktop'} />
      <Tint look={data} />
      <div
        className="absolute inset-0"
        style={{
          opacity: overlayOpacity(data),
          background:
            'linear-gradient(90deg, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 65%), linear-gradient(180deg, rgba(0,0,0,.35) 0%, rgba(0,0,0,.1) 35%, rgba(0,0,0,.78) 100%)',
        }}
      />
      <div className={cn('absolute inset-0 flex flex-col items-start justify-center', mobile ? 'gap-[5cqw] p-[6cqw]' : 'gap-[2.4cqw] p-[5cqw]')}>
        <p className={cn('font-semibold whitespace-pre-line', mobile ? 'text-[11cqw]' : 'text-[6.4cqw]', 'leading-[.95] tracking-[-.04em]')}>{data.heading}</p>
        <p className={cn('text-white/85', mobile ? 'text-[4.2cqw]' : 'max-w-[58ch] text-[1.2cqw]', 'leading-relaxed')}>{data.subheading}</p>
        <div className={cn('flex flex-wrap items-center gap-[2cqw] font-medium', mobile ? 'text-[3.4cqw]' : 'text-[1cqw]')}>
          {data.cta_label && <span className="border border-white/85 px-[1.6em] py-[1em] uppercase">{data.cta_label}</span>}
          {data.link_label && <span className="border-b">{data.link_label}</span>}
        </div>
      </div>
      {isBusy(video) && <p className="absolute top-3 right-3 bg-night/80 px-3 py-1.5 text-sm font-medium">Processing the video</p>}
    </div>
  )
}

function Footage({ video, poster, data, profile }: { video?: Media; poster?: Media; data: HeroData; profile: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const sources = video?.public?.sources ?? []
  const own = sources.filter((s) => s.profile === profile)
  const list = own.length ? own : sources
  const still = mediaUrl(poster) ?? undefined
  const source = list.map((s) => s.url).join()
  const style = { filter: lookFilter(data) || undefined, objectPosition: `${data.position_x}% ${data.position_y}%` }

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = data.playback_rate
  }, [data.playback_rate, source])

  if (!list.length) return still ? <img src={still} alt="" className="absolute inset-0 size-full object-cover" style={style} /> : null
  return (
    <video
      key={source}
      ref={ref}
      aria-label="Video preview"
      className="absolute inset-0 size-full object-cover"
      style={style}
      poster={still}
      autoPlay
      muted
      loop
      playsInline
      // loading a file puts the speed back to normal
      onLoadedMetadata={(e) => (e.currentTarget.playbackRate = data.playback_rate)}
    >
      {list.map((s) => (
        <source key={s.url} src={s.url} type={s.mime} />
      ))}
    </video>
  )
}
