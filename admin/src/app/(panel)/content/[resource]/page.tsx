'use client'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MoreHorizontal, Plus, Search } from 'lucide-react'
import Link from 'next/link'
import { notFound, useParams, useRouter } from 'next/navigation'
import { useDeferredValue, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { useChoices } from '@/components/fields/inputs'
import { Sortable, SortableItem } from '@/components/fields/sortable'
import { Page, Pager } from '@/components/page'
import { Button } from '@/components/ui/button'
import { Empty, ErrorState, Loading, STATUS, Tag } from '@/components/ui/feedback'
import { Input, Select } from '@/components/ui/input'
import { Menu, MenuItem } from '@/components/ui/menu'
import { Segmented } from '@/components/ui/tabs'
import { api, query } from '@/lib/api'
import { RESOURCES } from '@/lib/resources'
import type { ItemRow, Paged } from '@/lib/types'
import { cn, formatAgo, formatDate } from '@/lib/utils'

export default function ContentList() {
  const { resource } = useParams<{ resource: string }>()
  if (!RESOURCES[resource]) notFound()
  return <List key={resource} resource={resource} />
}

function List({ resource }: { resource: string }) {
  const info = RESOURCES[resource]
  const { can } = useAccount()
  const client = useQueryClient()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [author, setAuthor] = useState('')
  const [page, setPage] = useState(1)
  const search = useDeferredValue(q)
  const filtered = Boolean(search || status || category || author)
  const key = ['content', resource, 'list', search, status, category, author, page]
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: key,
    queryFn: () => api<Paged<ItemRow>>(`/${resource}${query({ q: search, status, category, author, page, size: info.sortable ? 200 : 20 })}`),
    placeholderData: keepPreviousData,
  })
  const canPublish = can(`${info.area}.publish`)
  const canCreate = can(`${info.area}.edit`) || (resource === 'articles' && can('articles.write'))
  const sortable = info.sortable && canPublish && !filtered && data?.pages === 1
  const order = useMutation({
    mutationFn: (ids: string[]) => api(`/${resource}/order`, { method: 'PUT', body: { ids } }),
    onMutate: (ids) => {
      const before = client.getQueryData<Paged<ItemRow>>(key)
      if (before) client.setQueryData(key, { ...before, items: ids.map((id) => before.items.find((i) => i.id === id)!) })
      return before
    },
    onSuccess: () => toast('New order is live.'),
    onError: (_e, _v, before) => client.setQueryData(key, before),
  })
  const change = (apply: () => void) => {
    apply()
    setPage(1)
  }
  const ids = data?.items.map((i) => i.id) ?? []

  return (
    <Page
      title={info.plural}
      actions={
        <>
          {info.page && can('pages.edit') && (
            <Button asChild variant="outline">
              <Link href={`/pages/${info.page}`}>Page text</Link>
            </Button>
          )}
          {canCreate && (
            <Button asChild>
              <Link href={`/content/${resource}/new`}>
                <Plus /> New {info.singular}
              </Link>
            </Button>
          )}
        </>
      }
    >
      <div className="mb-6 flex flex-wrap gap-3">
        {info.publishable && (
          <Segmented
            label="Status"
            value={status}
            onChange={(v) => change(() => setStatus(v))}
            options={[
              { value: '', label: 'All' },
              { value: 'published', label: 'Published' },
              { value: 'draft', label: 'Drafts' },
              ...(resource === 'articles' ? [{ value: 'scheduled', label: 'Scheduled' }] : []),
              { value: 'archived', label: 'Archived' },
            ]}
          />
        )}
        <div className="relative min-w-52 flex-1">
          <Search className="absolute top-3 left-3 size-4 text-muted" aria-hidden />
          <Input type="search" aria-label={`Search ${info.plural.toLowerCase()}`} placeholder="Search" className="pl-9" value={q} onChange={(e) => change(() => setQ(e.target.value))} />
        </div>
        {resource === 'articles' && (
          <>
            <Filter resource="categories" label="Category" value={category} onChange={(v) => change(() => setCategory(v))} />
            <Filter resource="authors" label="Author" value={author} onChange={(v) => change(() => setAuthor(v))} />
          </>
        )}
      </div>
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : !data.items.length ? (
        <Empty title={filtered ? 'Nothing matches.' : `No ${info.plural.toLowerCase()} yet.`}>
          {!filtered && canCreate && (
            <Button asChild variant="outline">
              <Link href={`/content/${resource}/new`}>New {info.singular}</Link>
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <Sortable
            ids={ids}
            onMove={(from, to) => {
              const next = [...ids]
              next.splice(to, 0, ...next.splice(from, 1))
              order.mutate(next)
            }}
          >
            <ul className={cn('divide-y divide-line border-y border-ink/80 transition-opacity', isPlaceholderData && 'opacity-50')}>
              {data.items.map((item) => (
                <SortableItem key={item.id} id={item.id} label={item.title} disabled={!sortable} className="flex items-center gap-2 hover:bg-mist">
                  {(handle) => <Row resource={resource} item={item} handle={handle} canPublish={canPublish} />}
                </SortableItem>
              ))}
            </ul>
          </Sortable>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </Page>
  )
}

function Filter({ resource, label, value, onChange }: { resource: string; label: string; value: string; onChange: (v: string) => void }) {
  const { data } = useChoices(resource)
  return (
    <Select aria-label={label} className="w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label === 'Category' ? 'All categories' : 'All authors'}</option>
      {data?.map((i) => (
        <option key={i.id} value={i.id}>
          {i.title}
        </option>
      ))}
    </Select>
  )
}

function Row({ resource, item, handle, canPublish }: { resource: string; item: ItemRow; handle: ReactNode; canPublish: boolean }) {
  const info = RESOURCES[resource]
  const client = useQueryClient()
  const router = useRouter()
  const confirm = useConfirm()
  const href = `/content/${resource}/${item.id}`
  const act = useMutation({
    mutationFn: ({ path = '', method = 'POST' }: { path?: string; method?: string; done: string }) => api(`/${resource}/${item.id}${path}`, { method }),
    onSuccess: (_r, { done }) => {
      client.invalidateQueries({ queryKey: ['content', resource] })
      toast(done)
    },
  })
  const details = [item.role, item.company, item.client_name, item.category ?? item.industry].filter(Boolean).join(', ')
  const status = item.status && STATUS[item.status]
  const pictures = ['projects', 'services', 'clients', 'articles', 'authors', 'testimonials'].includes(resource)

  return (
    <>
      {handle}
      <Link href={href} className="flex min-w-0 flex-1 items-center gap-4 py-3">
        {pictures && (
          <span className={cn('grid aspect-[4/3] w-20 shrink-0 place-items-center overflow-hidden rounded-sm bg-mist', resource === 'clients' && 'p-2')}>
            {item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" className={cn('size-full', resource === 'clients' ? 'object-contain' : 'object-cover')} />}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold tracking-tight">{item.title}</span>
          <span className="block truncate text-sm text-muted">
            {[details, item.is_featured && 'Featured', item.is_approved === false && 'Not approved yet'].filter(Boolean).join(' · ') || (item.slug ? `/${item.slug}` : '')}
          </span>
        </span>
        {status && (
          <span className="hidden flex-col items-end gap-0.5 sm:flex">
            <Tag tone={status.tone}>{item.status === 'scheduled' ? formatDate(item.published_at) : status.label}</Tag>
            {item.has_changes && <span className="text-sm text-muted">Unpublished changes</span>}
          </span>
        )}
        <span className="hidden w-24 text-right text-sm text-muted md:block">{formatAgo(item.updated_at)}</span>
      </Link>
      <Menu
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Actions for ${item.title}`} busy={act.isPending}>
            {!act.isPending && <MoreHorizontal />}
          </Button>
        }
      >
        <MenuItem onSelect={() => router.push(href)}>{item.can_edit ? 'Edit' : 'View'}</MenuItem>
        {info.publishable && canPublish && (item.status !== 'published' || item.has_changes) && (
          <MenuItem onSelect={() => act.mutate({ path: '/publish', done: 'Changes are live.' })}>Publish</MenuItem>
        )}
        {info.publishable && canPublish && (item.status === 'published' || item.status === 'scheduled') && (
          <MenuItem onSelect={() => act.mutate({ path: '/unpublish', done: 'Removed from the website.' })}>Unpublish</MenuItem>
        )}
        {info.publishable && canPublish && item.status !== 'archived' && (
          <MenuItem
            onSelect={async () => {
              if (await confirm({ title: `Archive “${item.title}”?`, text: 'It leaves the website and this list. You can bring it back from Archived.', action: 'Archive' }))
                act.mutate({ path: '/archive', done: 'Archived.' })
            }}
          >
            Archive
          </MenuItem>
        )}
        {item.can_edit && (
          <MenuItem
            danger
            onSelect={async () => {
              if (await confirm({ title: `Delete “${item.title}”?`, text: 'This cannot be undone.', action: 'Delete', danger: true })) act.mutate({ method: 'DELETE', done: 'Deleted.' })
            }}
          >
            Delete
          </MenuItem>
        )}
      </Menu>
    </>
  )
}
