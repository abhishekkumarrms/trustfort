'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'
import { FormProvider, useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { errorAt } from '@/lib/schema'
import type { Data, FieldDef, ItemDetail, ItemRow, SectionDetail } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAccount } from '../account'
import { useEditorForm } from '../editor'
import { Field, FieldGrid } from '../fields/field-form'
import { SliderInput, useChoices } from '../fields/inputs'
import { Sortable, SortableItem } from '../fields/sortable'
import { Button } from '../ui/button'
import { Switch } from '../ui/controls'
import { Dialog } from '../ui/dialog'
import { ErrorState, Loading } from '../ui/feedback'

interface LogosData {
  direction: 'left' | 'right'
  speed: number
  gap: number
  logo_height: number
  infinite: boolean
  pause_on_hover: boolean
  logos: { client: string; enabled: boolean }[]
}

export function LogosEditor({ section }: { section: SectionDetail }) {
  const { control, setValue, formState } = useFormContext()
  const { can } = useAccount()
  const { fields, append, remove, move, update } = useFieldArray({ control, name: 'logos', keyName: '_key' })
  const data = useWatch({ control }) as unknown as LogosData
  const clients = useChoices('clients')
  const [editing, setEditing] = useState<string | null>(null) // a client id, or "new"
  const [choosing, setChoosing] = useState(false)
  const def = (name: string) => section.fields.find((f) => f.name === name) as FieldDef
  const set = (name: string, value: unknown) => setValue(name, value, { shouldDirty: true })

  const byId = new Map(clients.data?.map((c) => [c.id, c]))
  const rows = data.logos ?? []
  const used = new Set(rows.map((r) => r.client))
  const spare = clients.data?.filter((c) => !used.has(c.id)) ?? []
  const listError = errorAt(formState.errors, 'logos')

  return (
    <div className="grid gap-x-12 gap-y-12 xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="min-w-0 space-y-12">
        <LogoPreview data={data} logos={rows.filter((r) => r.enabled).flatMap((r) => byId.get(r.client) ?? [])} />
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-3">
            <h2 className="text-2xl">Logos</h2>
            <div className="flex gap-2">
              {spare.length > 0 && (
                <Button variant="outline" size="sm" onClick={() => setChoosing(true)}>
                  Choose a client
                </Button>
              )}
              {can('catalog.edit') && (
                <Button size="sm" onClick={() => setEditing('new')}>
                  <Plus /> Add logo
                </Button>
              )}
            </div>
          </div>
          {listError && (
            <p role="alert" className="my-3 text-sm font-medium text-brand">
              {listError}
            </p>
          )}
          {clients.error ? (
            <ErrorState error={clients.error} retry={() => clients.refetch()} />
          ) : !clients.data ? (
            <Loading />
          ) : (
            <Sortable ids={fields.map((f) => f._key)} onMove={move}>
              <ol className="divide-y divide-line">
                {fields.map((field, i) => {
                  const row = rows[i]
                  const client = row && byId.get(row.client)
                  const name = client?.title ?? 'Missing client'
                  const error = errorAt(formState.errors, `logos.${i}`)
                  return (
                    <SortableItem key={field._key} id={field._key} label={name} className="flex items-center gap-1.5 py-2 sm:gap-3">
                      {(handle) => (
                        <>
                          {handle}
                          <LogoThumb client={client} dim={!row?.enabled} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">{name}</p>
                            {error ? (
                              <p role="alert" className="text-sm font-medium text-brand">
                                {error}
                              </p>
                            ) : (
                              client && !client.is_approved && <p className="text-sm text-muted">Permission not confirmed</p>
                            )}
                          </div>
                          <Switch aria-label={`Show ${name}`} checked={row?.enabled ?? false} onCheckedChange={(enabled) => update(i, { client: row.client, enabled })} />
                          {can('catalog.edit') && client && (
                            <Button variant="ghost" size="icon" aria-label={`Edit ${name}`} onClick={() => setEditing(client.id)}>
                              <Pencil />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" aria-label={`Remove ${name}`} onClick={() => remove(i)}>
                            <X />
                          </Button>
                        </>
                      )}
                    </SortableItem>
                  )
                })}
              </ol>
            </Sortable>
          )}
          <p className="mt-4 text-sm text-muted">
            Removing a logo here keeps the client in{' '}
            <Link href="/content/clients" className="underline underline-offset-4 hover:text-ink">
              Clients
            </Link>
            .
          </p>
        </section>
      </div>
      <section>
        <h2 className="mb-6 border-b border-ink pb-3 text-2xl">Display</h2>
        <div className="space-y-5">
          <Field def={def('heading')} name="heading" />
          <Field def={def('show_heading')} name="show_heading" />
          <Field def={def('direction')} name="direction" />
          <SliderInput def={def('speed')} value={data.speed} onChange={(v) => set('speed', v)} unit="px/s" />
          <SliderInput def={def('gap')} value={data.gap} onChange={(v) => set('gap', v)} unit="px" />
          <SliderInput def={def('logo_height')} value={data.logo_height} onChange={(v) => set('logo_height', v)} unit="px" />
          {['infinite', 'pause_on_hover', 'show_desktop', 'show_mobile'].map((name) => (
            <Field key={name} def={def(name)} name={name} />
          ))}
        </div>
      </section>

      {editing && (
        <ClientDialog
          id={editing}
          onClose={() => setEditing(null)}
          onSaved={(client) => {
            if (editing === 'new') append({ client: client.id, enabled: true })
          }}
        />
      )}
      <Dialog open={choosing} onOpenChange={setChoosing} title="Choose a client">
        <ul className="divide-y divide-line border-y border-line">
          {spare.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="flex w-full items-center gap-4 py-2 text-left font-semibold hover:bg-mist"
                onClick={() => {
                  append({ client: c.id, enabled: true })
                  setChoosing(false)
                }}
              >
                <LogoThumb client={c} />
                {c.title}
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </div>
  )
}

const LogoThumb = ({ client, dim }: { client?: ItemRow; dim?: boolean }) => (
  <span className={cn('relative h-12 w-16 shrink-0 sm:w-24 rounded-sm bg-mist transition-opacity', dim && 'opacity-30')}>
    {client?.thumbnail && <img src={client.thumbnail} alt="" className="absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] object-contain" />}
  </span>
)

/* ---------- Client details, without leaving the strip ---------- */
const SHORT = ['name', 'logo', 'logo_alt', 'website', 'industry', 'is_approved']

function ClientDialog({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: (client: ItemDetail) => void }) {
  const { data, error } = useQuery({ queryKey: ['content', 'clients', id, 'quick'], queryFn: () => api<ItemDetail>(`/clients/${id}`), gcTime: 0, refetchOnWindowFocus: false })
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={id === 'new' ? 'Add logo' : 'Edit logo'}>
      {error ? <ErrorState error={error} /> : data ? <ClientForm id={id} item={data} onClose={onClose} onSaved={onSaved} /> : <Loading />}
    </Dialog>
  )
}

function ClientForm({ id, item, onClose, onSaved }: { id: string; item: ItemDetail; onClose: () => void; onSaved: (client: ItemDetail) => void }) {
  const client = useQueryClient()
  const fields = item.fields.filter((f) => SHORT.includes(f.name))
  const { form, showError } = useEditorForm(item.fields, item.data)
  const save = useMutation({
    mutationFn: (data: Data) => (id === 'new' ? api<ItemDetail>('/clients', { body: { data } }) : api<ItemDetail>(`/clients/${id}`, { method: 'PUT', body: { data, version: item.version } })),
    meta: { quiet: true },
    onError: showError,
    onSuccess: async (saved) => {
      await client.invalidateQueries({ queryKey: ['content', 'clients'] })
      onSaved(saved)
      onClose()
      toast(id === 'new' ? 'Logo added. Publish to show it on the website.' : 'Saved. Publish to update the website.')
    },
  })
  const submit = () => {
    const data = form.getValues()
    form.clearErrors()
    const missing: Record<string, string> = {}
    if (!String(data.name).trim()) missing.name = 'Enter the company name.'
    if (!data.logo) missing.logo = 'Choose a logo.'
    for (const [name, message] of Object.entries(missing)) form.setError(name, { message })
    if (!Object.keys(missing).length) save.mutate(data)
  }
  return (
    <FormProvider {...form}>
      <FieldGrid fields={fields} />
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button busy={save.isPending} onClick={submit}>
          {id === 'new' ? 'Add logo' : 'Save'}
        </Button>
      </div>
    </FormProvider>
  )
}

/* ---------- Preview ---------- */
function LogoPreview({ data, logos }: { data: LogosData; logos: ItemRow[] }) {
  const rows = logos.length > 6 ? [logos.slice(0, Math.ceil(logos.length / 2)), logos.slice(Math.ceil(logos.length / 2))] : [logos]
  if (!logos.length) return <p className="grid h-40 place-items-center rounded-sm bg-mist text-muted">Turn on a logo to see the preview.</p>
  return (
    <div className={cn('group space-y-6 overflow-hidden border-y border-line py-10', data.infinite && 'mask-x-from-88% mask-x-to-100%')} aria-label="Preview" role="img">
      {rows.map((row, i) => (
        <PreviewRow key={i} row={row} data={data} reverse={(data.direction === 'right') !== (i % 2 === 1)} />
      ))}
    </div>
  )
}

function PreviewRow({ row, data, reverse }: { row: ItemRow[]; data: LogosData; reverse: boolean }) {
  const set = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!set.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(set.current)
    return () => observer.disconnect()
  }, [])
  const track = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = track.current
    if (!el || !data.infinite || !width || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const move = el.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-width}px)` }], {
      duration: (width / data.speed) * 1000,
      iterations: Infinity,
      direction: reverse ? 'reverse' : 'normal',
    })
    const speed = (rate: number) => () => move.updatePlaybackRate(rate)
    const [slow, resume] = [speed(data.pause_on_hover ? 0 : 0.25), speed(1)]
    el.addEventListener('pointerenter', slow)
    el.addEventListener('pointerleave', resume)
    return () => {
      move.cancel()
      el.removeEventListener('pointerenter', slow)
      el.removeEventListener('pointerleave', resume)
    }
  }, [width, data.speed, data.infinite, data.pause_on_hover, reverse])

  const copies = data.infinite ? (width ? Math.ceil(1600 / width) + 1 : 1) : 1
  return (
    <div ref={track} className={cn('flex', data.infinite ? 'w-max' : 'flex-wrap justify-center')}>
      {Array.from({ length: copies }, (_, copy) => (
        <div key={copy} ref={copy === 0 ? set : undefined} className={cn('flex items-center', !data.infinite && 'flex-wrap justify-center gap-y-5')}>
          {row.map((c) => (
            <span key={c.id} style={{ paddingInline: data.gap / 2 }} className="shrink-0">
              {c.thumbnail ? <img src={c.thumbnail} alt="" style={{ height: data.logo_height }} className="w-auto max-w-none" /> : <span className="font-semibold text-muted">{c.title}</span>}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}
