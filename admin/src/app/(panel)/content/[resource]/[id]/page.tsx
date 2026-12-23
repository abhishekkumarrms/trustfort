'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import Link from 'next/link'
import { notFound, useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { EditorBar, openPreview, Revisions, useEditorForm, useLeaveGuard } from '@/components/editor'
import { FieldForm } from '@/components/fields/field-form'
import { Page } from '@/components/page'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { ErrorState, Loading, STATUS, Tag } from '@/components/ui/feedback'
import { Menu, MenuItem } from '@/components/ui/menu'
import { api } from '@/lib/api'
import { RESOURCES } from '@/lib/resources'
import type { ItemDetail } from '@/lib/types'
import { formatDate } from '@/lib/utils'

const PREVIEW: Record<string, (slug: string) => string> = {
  articles: (slug) => `/articles/${slug}`,
  projects: (slug) => `/works/${slug}`,
  services: () => '/services',
  clients: () => '/clients',
  testimonials: () => '/about',
}

export default function ItemPage() {
  const { resource, id } = useParams<{ resource: string; id: string }>()
  const info = RESOURCES[resource]
  if (!info) notFound()
  const { data, error, refetch } = useQuery({
    queryKey: ['item', resource, id],
    queryFn: () => api<ItemDetail>(`/${resource}/${id}`),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const back = { href: `/content/${resource}`, label: info.plural }
  const title = id === 'new' ? `New ${info.singular}` : info.singular.replace(/^./, (c) => c.toUpperCase())
  if (error) return <Page title={title} back={back}><ErrorState error={error} retry={() => refetch()} /></Page>
  if (!data) return <Page title={title} back={back}><Loading /></Page>
  return <ItemEditor key={id} resource={resource} initial={data} />
}

function ItemEditor({ resource, initial }: { resource: string; initial: ItemDetail }) {
  const info = RESOURCES[resource]
  const { can } = useAccount()
  const client = useQueryClient()
  const router = useRouter()
  const confirm = useConfirm()
  const [item, setItem] = useState(initial)
  const [history, setHistory] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const { form, check, showError } = useEditorForm(item.fields, item.data)
  const isNew = !item.id
  const editable = isNew || item.can_edit
  const dirty = editable && form.formState.isDirty
  const path = `/${resource}/${item.id}`
  const canPublish = info.publishable && can(`${info.area}.publish`)
  useLeaveGuard(dirty)

  const load = (next: ItemDetail) => {
    setItem(next)
    form.reset(next.data)
    client.invalidateQueries({ queryKey: ['content', resource] })
    client.invalidateQueries({ queryKey: ['revisions', `/${resource}/${next.id}`] })
    // a new item gets its own address without reloading the form
    if (isNew) window.history.replaceState(null, '', `/content/${resource}/${next.id}`)
  }
  const store = async () => {
    if (!dirty && !isNew) return item
    const body = { data: form.getValues(), version: item.version }
    const next = await (isNew ? api<ItemDetail>(`/${resource}`, { body }) : api<ItemDetail>(path, { method: 'PUT', body }))
    load(next)
    return next
  }

  const shared = { meta: { quiet: true }, onError: showError }
  const save = useMutation({ mutationFn: store, onSuccess: () => toast(info.publishable ? 'Draft saved.' : 'Saved.'), ...shared })
  const publish = useMutation({
    mutationFn: async (publish_at: string | null) => {
      const saved = await store()
      return api<ItemDetail>(`/${resource}/${saved.id}/publish`, { body: { publish_at } })
    },
    onSuccess: (next) => {
      load(next)
      setScheduling(false)
      toast(next.status === 'scheduled' ? `Scheduled for ${formatDate(next.published_at)}.` : 'Changes are live.')
    },
    ...shared,
  })
  const preview = useMutation({
    mutationFn: async () => {
      const saved = await store()
      await openPreview(PREVIEW[resource](saved.slug ?? ''))
    },
    ...shared,
  })
  const move = useMutation({
    mutationFn: ({ to }: { to: 'unpublish' | 'archive'; done: string }) => api<ItemDetail>(`${path}/${to}`, { method: 'POST' }),
    onSuccess: (next, { done }) => {
      load(next)
      toast(done)
    },
  })
  const remove = useMutation({
    mutationFn: () => api(path, { method: 'DELETE' }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['content', resource] })
      toast('Deleted.')
      router.push(`/content/${resource}`)
    },
  })
  const busy = save.isPending || publish.isPending || preview.isPending || move.isPending || remove.isPending
  const status = item.status && STATUS[item.status]
  return (
    <Page title={isNew ? `New ${info.singular}` : item.title} back={{ href: `/content/${resource}`, label: info.plural }}
      actions={
        resource === 'services' && !isNew && (
          <Button asChild variant="outline">
            <Link href={`/content/services/related-work?service=${item.id}`}>Related work</Link>
          </Button>
        )
      }
    >
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy && editable && (dirty || isNew) && check(!info.publishable)) save.mutate()
          }}
        >
          <fieldset disabled={!editable} className="max-w-3xl min-w-0">
            <FieldForm fields={item.fields.map((f) => (f.kind === 'slug' && !f.help ? { ...f, help: 'Leave empty to create it from the title.' } : f))} />
          </fieldset>
          <EditorBar
            state={
              <>
                {dirty && <Tag tone="alert">Unsaved changes</Tag>}
                {!dirty && status && <Tag tone={status.tone}>{status.label}</Tag>}
                {item.status === 'scheduled' && <span>{formatDate(item.published_at)}</span>}
                {!dirty && item.has_changes && <span className="text-muted">Draft has changes that are not live</span>}
                {!editable && <span className="text-muted">You can view this but not change it.</span>}
              </>
            }
          >
            {!isNew && editable && (
              <Menu
                trigger={
                  <Button variant="ghost" size="icon" aria-label="More">
                    <MoreHorizontal />
                  </Button>
                }
              >
                {info.publishable && <MenuItem onSelect={() => setHistory(true)}>Published versions</MenuItem>}
                {canPublish && resource === 'articles' && item.status !== 'published' && (
                  <MenuItem disabled={busy} onSelect={() => check(true) && setScheduling(true)}>
                    Schedule
                  </MenuItem>
                )}
                {canPublish && (item.status === 'published' || item.status === 'scheduled') && (
                  <MenuItem disabled={busy || dirty} onSelect={() => move.mutate({ to: 'unpublish', done: 'Removed from the website.' })}>
                    Unpublish
                  </MenuItem>
                )}
                {canPublish && item.status !== 'archived' && (
                  <MenuItem disabled={busy || dirty} onSelect={() => move.mutate({ to: 'archive', done: 'Archived.' })}>
                    Archive
                  </MenuItem>
                )}
                <MenuItem
                  danger
                  disabled={busy}
                  onSelect={async () => {
                    if (await confirm({ title: `Delete this ${info.singular}?`, text: 'This cannot be undone.', action: 'Delete', danger: true })) remove.mutate()
                  }}
                >
                  Delete
                </MenuItem>
              </Menu>
            )}
            {PREVIEW[resource] && editable && (
              <Button variant="outline" busy={preview.isPending} disabled={busy} onClick={() => check(false) && preview.mutate()}>
                Preview
              </Button>
            )}
            {editable && (
              <Button type="submit" variant={canPublish ? 'outline' : 'primary'} busy={save.isPending} disabled={busy || (!dirty && !isNew)}>
                {info.publishable ? 'Save draft' : 'Save'}
              </Button>
            )}
            {canPublish && (
              <Button busy={publish.isPending} disabled={busy || (!dirty && item.status === 'published' && !item.has_changes)} onClick={() => check(true) && publish.mutate(null)}>
                Publish
              </Button>
            )}
          </EditorBar>
        </form>
      </FormProvider>
      {!isNew && info.publishable && (
        <Revisions
          path={path}
          open={history}
          onClose={() => setHistory(false)}
          onRestored={(next) => {
            load(next)
            toast('Version restored as a draft. Publish to make it live.')
          }}
        />
      )}
      {scheduling && <ScheduleDialog busy={publish.isPending} onClose={() => setScheduling(false)} onSchedule={(at) => publish.mutate(at)} />}
    </Page>
  )
}

function ScheduleDialog({ busy, onClose, onSchedule }: { busy: boolean; onClose: () => void; onSchedule: (at: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Schedule"
      footer={
        <Button
          busy={busy}
          onClick={() => {
            const at = new Date(value)
            if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) setError('Choose a time in the future.')
            else onSchedule(at.toISOString())
          }}
        >
          Schedule
        </Button>
      }
    >
      <TextField label="Publish on" type="datetime-local" value={value} error={error} help={`Your time zone, ${Intl.DateTimeFormat().resolvedOptions().timeZone}.`} onChange={(e) => setValue(e.target.value)} />
    </Dialog>
  )
}
