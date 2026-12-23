'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { openPreview } from '@/components/editor'
import { Sortable, SortableItem } from '@/components/fields/sortable'
import { Page } from '@/components/page'
import { Button } from '@/components/ui/button'
import { ErrorState, Loading, Tag } from '@/components/ui/feedback'
import { api } from '@/lib/api'
import type { SectionSummary } from '@/lib/types'
import { formatAgo } from '@/lib/utils'

interface PageData {
  slug: string
  name: string
  path: string
  sections: SectionSummary[]
  order_changed: boolean
}

const RECORDS: Record<string, { href: string; label: string }> = {
  services: { href: '/content/services', label: 'Services' },
  works: { href: '/content/projects', label: 'Works' },
  clients: { href: '/content/clients', label: 'Clients' },
  articles: { href: '/content/articles', label: 'Articles' },
}

export default function PageOverview() {
  const { slug } = useParams<{ slug: string }>()
  const { can } = useAccount()
  const client = useQueryClient()
  const key = ['page', slug]
  const { data, error, refetch } = useQuery({ queryKey: key, queryFn: () => api<PageData>(`/pages/${slug}`) })
  const keep = (next: PageData) => client.setQueryData(key, next)
  const reorder = useMutation({
    mutationFn: (keys: string[]) => api<PageData>(`/pages/${slug}/order`, { method: 'PUT', body: { keys } }),
    onMutate: (keys) => {
      const before = client.getQueryData<PageData>(key)
      if (before) {
        const sorted = keys.map((k) => before.sections.find((s) => s.key === k)!)
        keep({ ...before, sections: before.sections.map((s) => (s.movable ? sorted.shift()! : s)) })
      }
      return before
    },
    onSuccess: keep,
    onError: (_e, _v, before) => before && keep(before),
  })
  const publishOrder = useMutation({
    mutationFn: () => api<PageData>(`/pages/${slug}/order/publish`, { method: 'POST' }),
    onSuccess: (next) => {
      keep(next)
      toast('The new order is live.')
    },
  })
  const preview = useMutation({ mutationFn: () => openPreview(data!.path) })

  if (error) return <Page title="Page"><ErrorState error={error} retry={() => refetch()} /></Page>
  if (!data) return <Page title="Page"><Loading /></Page>
  const movable = data.sections.filter((s) => s.movable).map((s) => s.key)
  const records = RECORDS[slug]

  return (
    <Page
      title={records ? `${data.name} page` : data.name}
      back={records}
      actions={
        <>
          <Button variant="outline" busy={preview.isPending} onClick={() => preview.mutate()}>
            Preview <ExternalLink />
          </Button>
          {data.order_changed && can('pages.publish') && (
            <Button busy={publishOrder.isPending} onClick={() => publishOrder.mutate()}>
              Publish new order
            </Button>
          )}
        </>
      }
    >
      <Sortable
        ids={movable}
        onMove={(from, to) => {
          const next = [...movable]
          next.splice(to, 0, ...next.splice(from, 1))
          reorder.mutate(next)
        }}
      >
        <ul className="divide-y divide-line border-y border-ink/80">
          {data.sections.map((s) => (
            <SortableItem key={s.key} id={s.key} label={s.name} disabled={!s.movable} className="group flex items-center hover:bg-mist">
              {(handle) => (
                <>
                  <span className={movable.length ? 'w-10' : undefined}>{handle}</span>
                  <Link href={`/pages/${slug}/${s.key}`} className="flex min-w-0 flex-1 items-center gap-6 py-5 pr-3">
                    <span className="min-w-0 flex-1 text-xl font-semibold tracking-tight">{s.name}</span>
                    <span className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-6">
                      {s.has_changes && <Tag tone="wait">Unpublished changes</Tag>}
                      <Tag tone={s.is_live ? 'live' : 'quiet'}>{s.is_live ? 'Live' : s.published_at ? 'Hidden' : 'Not published'}</Tag>
                      <span className="hidden w-24 text-right text-sm text-muted md:block">{formatAgo(s.updated_at)}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink/30 transition-transform duration-300 ease-site group-hover:translate-x-1 group-hover:text-brand" aria-hidden />
                  </Link>
                </>
              )}
            </SortableItem>
          ))}
        </ul>
      </Sortable>
    </Page>
  )
}
