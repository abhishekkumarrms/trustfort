'use client'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useId, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { EditorBar, openPreview, useLeaveGuard } from '@/components/editor'
import { useChoices } from '@/components/fields/inputs'
import { Sortable, SortableItem } from '@/components/fields/sortable'
import { MediaPicker } from '@/components/media/picker'
import { Thumb } from '@/components/media/thumb'
import { useMedia } from '@/components/media/use-media'
import { Page } from '@/components/page'
import { DEVICES, PreviewFrame, type Device } from '@/components/preview-frame'
import { Frame, TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Empty, ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { Select } from '@/components/ui/input'
import { Segmented } from '@/components/ui/tabs'
import { api, ApiError } from '@/lib/api'
import type { Media } from '@/lib/types'
import { cn, formatDate } from '@/lib/utils'
import { RelatedWork, type RelatedPicture } from '@/shared/related/RelatedWork'

interface Item {
  id: string
  title: string
  slug: string
  image: string | null
  alt: string
  project: string | null
  is_active: boolean
  /** Added here and not saved yet, so the id is only for this screen. */
  fresh?: boolean
}
interface Summary {
  id: string
  name: string
  total: number
  missing_images: number
  has_changes: boolean
  is_live: boolean
}
interface Collection extends Summary {
  items: Item[]
  default_image: string | null
  max: number
  version: number
  published_at: string | null
  can_publish: boolean
}

export default function RelatedWorkPage() {
  return (
    <Suspense fallback={<Page title="Related work"><Loading /></Page>}>
      <Manager />
    </Suspense>
  )
}

function Manager() {
  const wanted = useSearchParams().get('service')
  const router = useRouter()
  const confirm = useConfirm()
  const [dirty, setDirty] = useState(false)
  const services = useQuery({ queryKey: ['related-work'], queryFn: () => api<{ items: Summary[] }>('/related-work').then((r) => r.items) })
  const id = services.data?.find((s) => s.id === wanted)?.id ?? services.data?.[0]?.id
  const collection = useQuery({
    queryKey: ['related-work', id],
    queryFn: () => api<Collection>(`/services/${id}/related-work`),
    enabled: Boolean(id),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const open = async (next: string) => {
    if (next === id) return
    if (dirty && !(await confirm({ title: 'Leave without saving?', text: 'Your changes to this service will be lost.', action: 'Leave', danger: true }))) return
    setDirty(false)
    router.replace(`/content/services/related-work?service=${next}`, { scroll: false })
  }
  const error = services.error ?? collection.error
  return (
    <Page title="Related work" wide back={{ href: '/content/services', label: 'Services' }} note="Choose a service, then set the buttons visitors see under it and the picture each one shows.">
      {error ? (
        <ErrorState error={error} retry={() => (services.error ? services.refetch() : collection.refetch())} />
      ) : !services.data ? (
        <Loading />
      ) : !services.data.length ? (
        <Empty title="Add a service first." />
      ) : (
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <nav aria-label="Services">
            <ul className="divide-y divide-line border-y border-ink/80">
              {services.data.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={s.id === id || undefined}
                    onClick={() => open(s.id)}
                    className={cn('relative w-full py-3 pl-3 text-left hover:bg-mist', 'before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-brand', s.id !== id && 'before:hidden')}
                  >
                    <span className={cn('block leading-tight font-semibold', s.id !== id && 'text-ink/65')}>{s.name}</span>
                    <span className="mt-0.5 block text-sm text-muted">
                      {s.total === 1 ? '1 item' : `${s.total} items`}
                      {s.has_changes && ', not all live'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          {collection.data ? <Editor key={id} initial={collection.data} onDirty={setDirty} /> : <Loading />}
        </div>
      )}
    </Page>
  )
}

const same = (a: Item[], b: Item[]) => JSON.stringify(a) === JSON.stringify(b)

function Editor({ initial, onDirty }: { initial: Collection; onDirty: (dirty: boolean) => void }) {
  const { can } = useAccount()
  const client = useQueryClient()
  const confirm = useConfirm()
  const [saved, setSaved] = useState(initial)
  const [items, setItems] = useState(initial.items)
  const [errors, setErrors] = useState<Record<string, string>>({})
  // null: adding; an id: choosing the picture for that item
  const [picking, setPicking] = useState<{ for: string | null } | null>(null)
  const editable = can('catalog.edit')
  const dirty = !same(items, saved.items)
  const left = saved.max - items.length
  useLeaveGuard(dirty)

  const change = (next: Item[]) => {
    setItems(next)
    onDirty(!same(next, saved.items))
  }
  const edit = (id: string, patch: Partial<Item>) => {
    change(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
    setErrors({})
  }
  const load = (next: Collection) => {
    setSaved(next)
    setItems(next.items)
    setErrors({})
    onDirty(false)
    client.invalidateQueries({ queryKey: ['related-work'], exact: true })
  }
  const showError = (error: unknown) => {
    if (!(error instanceof ApiError)) return void toast.error('Something went wrong. Please try again.')
    setErrors(error.fields)
    toast.error(error.message)
  }
  const store = async () => {
    if (!dirty) return
    const body = { items: items.map(({ fresh, id, ...i }) => (fresh ? i : { id, ...i })), version: saved.version }
    load(await api<Collection>(`/services/${saved.id}/related-work`, { method: 'PUT', body }))
  }
  const shared = { meta: { quiet: true }, onError: showError }
  const save = useMutation({ mutationFn: store, onSuccess: () => toast('Draft saved.'), ...shared })
  const publish = useMutation({
    mutationFn: async () => {
      await store()
      return api<Collection>(`/services/${saved.id}/related-work/publish`, { method: 'POST' })
    },
    onSuccess: (next) => {
      load(next)
      toast('Changes are live.')
    },
    ...shared,
  })
  const preview = useMutation({
    mutationFn: async () => {
      await store()
      await openPreview('/services')
    },
    ...shared,
  })
  const busy = save.isPending || publish.isPending || preview.isPending

  const choose = (files: Media[]) => {
    if (picking?.for) return edit(picking.for, { image: files[0].id, alt: files[0].alt })
    change([
      ...items,
      ...files.map((m) => ({ id: crypto.randomUUID(), fresh: true, title: '', slug: '', image: m.id, alt: m.alt, project: null, is_active: true })),
    ])
  }
  const remove = async (item: Item) => {
    if (await confirm({ title: `Remove “${item.title || 'this item'}”?`, text: 'It leaves the website when you publish. The picture stays in the media library.', action: 'Remove', danger: true }))
      change(items.filter((i) => i.id !== item.id))
  }

  return (
    <div className="min-w-0 space-y-12">
      <Preview items={items} fallback={saved.default_image} />
      <section>
        <div className="mb-2 flex items-end justify-between gap-4 border-b border-ink pb-3">
          <h2 className="text-2xl">Items</h2>
          <span className="text-sm text-muted">
            {items.length} of {saved.max}
          </span>
        </div>
        {items.length ? (
          <Sortable
            ids={items.map((i) => i.id)}
            onMove={(from, to) => {
              const next = [...items]
              next.splice(to, 0, ...next.splice(from, 1))
              change(next)
            }}
          >
            <ol className="divide-y divide-line">
              {items.map((item, i) => (
                <SortableItem key={item.id} id={item.id} label={item.title || `item ${i + 1}`} disabled={!editable} className="flex items-start gap-3 py-5">
                  {(handle) => (
                    <Row
                      item={item}
                      handle={handle}
                      disabled={!editable}
                      error={(name) => errors[`items.${i}.${name}`] ?? (name === 'title' ? errors[`items.${i}`] : undefined)}
                      onEdit={(patch) => edit(item.id, patch)}
                      onPick={() => setPicking({ for: item.id })}
                      onRemove={() => remove(item)}
                    />
                  )}
                </SortableItem>
              ))}
            </ol>
          </Sortable>
        ) : (
          <Empty title="No related work yet." />
        )}
        {editable && left > 0 && (
          <Button variant="outline" className="mt-4" onClick={() => setPicking({ for: null })}>
            <Plus /> Add work
          </Button>
        )}
      </section>
      <EditorBar
        state={
          <>
            {dirty ? (
              <Tag tone="alert">Unsaved changes</Tag>
            ) : saved.has_changes ? (
              <Tag tone="wait">Draft has changes that are not live</Tag>
            ) : (
              <Tag tone="live">{saved.published_at ? `Live since ${formatDate(saved.published_at)}` : 'Nothing to publish'}</Tag>
            )}
            {!saved.is_live && <span className="text-muted">This service is not published, so visitors cannot see it yet.</span>}
          </>
        }
      >
        {editable && (
          <>
            <Button variant="outline" busy={preview.isPending} disabled={busy} onClick={() => preview.mutate()}>
              Preview
            </Button>
            <Button variant="outline" busy={save.isPending} disabled={busy || !dirty} onClick={() => save.mutate()}>
              Save draft
            </Button>
          </>
        )}
        {saved.can_publish && (
          <Button busy={publish.isPending} disabled={busy || (!dirty && !saved.has_changes)} onClick={() => publish.mutate()}>
            Publish
          </Button>
        )}
      </EditorBar>
      <MediaPicker open={Boolean(picking)} onOpenChange={(open) => !open && setPicking(null)} kinds={['image']} max={picking?.for ? 1 : Math.max(left, 1)} onChoose={choose} />
    </div>
  )
}

interface RowProps {
  item: Item
  handle: ReactNode
  disabled: boolean
  error: (name: string) => string | undefined
  onEdit: (patch: Partial<Item>) => void
  onPick: () => void
  onRemove: () => void
}

function Row({ item, handle, disabled, error, onEdit, onPick, onRemove }: RowProps) {
  const id = useId()
  const { data: media } = useMedia(item.image)
  const projects = useChoices('projects')
  const name = item.title || 'this item'
  return (
    <>
      {handle}
      <fieldset disabled={disabled} className={cn('grid min-w-0 flex-1 gap-x-6 gap-y-4 sm:grid-cols-[11rem_minmax(0,1fr)]', !item.is_active && 'opacity-60')}>
        <div>
          <button type="button" onClick={onPick} aria-label={`${item.image ? 'Replace' : 'Choose'} the picture for ${name}`} className="block w-full">
            <Thumb media={item.image ? media : null} className={cn('aspect-video w-full', !item.image && 'border border-dashed border-ink/25 hover:border-ink')} />
          </button>
          <p className={cn('mt-1.5 text-sm', error('image') ? 'font-medium text-brand' : 'text-muted')}>
            {error('image') ?? (item.image ? '16:9, cropped to fit' : 'No picture. The service photo shows instead.')}
          </p>
        </div>
        <div className="grid min-w-0 content-start gap-4 sm:grid-cols-2">
          <TextField label="Title" value={item.title} maxLength={60} error={error('title')} onChange={(e) => onEdit({ title: e.target.value })} />
          <Frame id={id} label="Project" help="Adds a link to its page." error={error('project')}>
            <Select id={id} value={item.project ?? ''} disabled={!projects.data} onChange={(e) => onEdit({ project: e.target.value || null })}>
              <option value="">None</option>
              {projects.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </Frame>
          <div className="sm:col-span-2">
            <TextField label="Image description" value={item.alt} maxLength={300} error={error('alt')} help="Read aloud to people who cannot see the picture." onChange={(e) => onEdit({ alt: e.target.value })} />
          </div>
        </div>
      </fieldset>
      <div className="flex items-center gap-2 max-sm:flex-col-reverse">
        <Switch aria-label={`Show ${name} on the website`} checked={item.is_active} disabled={disabled} onCheckedChange={(is_active) => onEdit({ is_active })} />
        {!disabled && (
          <Button variant="ghost" size="icon" aria-label={`Remove ${name}`} onClick={onRemove}>
            <Trash2 />
          </Button>
        )}
      </div>
    </>
  )
}

/** The website's own component, fed with what is on screen now. */
function Preview({ items, fallback }: { items: Item[]; fallback: string | null }) {
  const [device, setDevice] = useState<Device>('desktop')
  const shown = items.filter((i) => i.is_active)
  const ids = [...new Set([fallback, ...shown.map((i) => i.image)].filter((i): i is string => Boolean(i)))]
  const files = useQueries({ queries: ids.map((id) => ({ queryKey: ['media', 'item', id], queryFn: () => api<Media>(`/media/${id}`) })) })
  const picture = (id: string | null, alt?: string): RelatedPicture | null => {
    const media = files.find((f) => f.data?.id === id)?.data
    return media?.public ? { url: media.public.url, alt: alt || media.alt } : null
  }
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl">Preview</h2>
          <p className="text-sm text-muted">Point at the buttons or click them, as a visitor would.</p>
        </div>
        <Segmented label="Screen" value={device} onChange={setDevice} options={DEVICES} />
      </div>
      <PreviewFrame device={device} label="Related work preview">
        <div style={{ padding: '0 20px 56px', minHeight: 200 }}>
          {shown.length ? (
            <RelatedWork
              items={shown.map((i) => ({ id: i.id, title: i.title || 'Untitled', image: picture(i.image, i.alt), project: i.project }))}
              fallback={picture(fallback)}
              link={() => <a href="#project" onClick={(e) => e.preventDefault()}>View project</a>}
            />
          ) : (
            <p style={{ paddingTop: 90, textAlign: 'center', color: '#6b6b75', fontSize: 18 }}>Add work to see it here. Without any, this part of the page stays hidden.</p>
          )}
        </div>
      </PreviewFrame>
    </section>
  )
}
