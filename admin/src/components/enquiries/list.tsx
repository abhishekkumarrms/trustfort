'use client'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Paperclip, Search } from 'lucide-react'
import Link from 'next/link'
import { useDeferredValue, useState } from 'react'
import { api, query } from '@/lib/api'
import type { Paged } from '@/lib/types'
import { formatAgo } from '@/lib/utils'
import { Page, Pager } from '../page'
import { Empty, ErrorState, Loading, Tag } from '../ui/feedback'
import { Input } from '../ui/input'
import { Segmented } from '../ui/tabs'

export const KINDS: Record<string, string> = { project: 'Project enquiries', vendor: 'Vendor applications', career: 'Career applications' }
export const STATUSES = {
  new: { label: 'New', tone: 'alert' },
  in_progress: { label: 'In progress', tone: 'wait' },
  replied: { label: 'Replied', tone: 'live' },
  closed: { label: 'Closed', tone: 'quiet' },
  spam: { label: 'Spam', tone: 'quiet' },
} as const
export type EnquiryStatus = keyof typeof STATUSES

export interface EnquiryRow {
  id: string
  kind: string
  kind_label: string
  reference: string
  name: string
  email: string
  company: string
  status: EnquiryStatus
  files: number
  created_at: string
}

export function EnquiryList({ kind }: { kind: string }) {
  const all = kind === 'all'
  const kinds = useQuery({
    queryKey: ['enquiries', 'kinds'],
    queryFn: () => api<{ items: { slug: string; name: string }[] }>('/enquiries/kinds'),
  })
  const title = all ? 'All enquiries' : (KINDS[kind] ?? kinds.data?.items.find((k) => k.slug === kind)?.name ?? 'Enquiries')
  const [status, setStatus] = useState<'' | EnquiryStatus>('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const search = useDeferredValue(q)
  const { data, error, refetch } = useQuery({
    queryKey: ['enquiries', kind, status, search, page],
    queryFn: () => api<Paged<EnquiryRow>>(`/enquiries${query({ kind: all ? '' : kind, status, q: search, page })}`),
    placeholderData: keepPreviousData,
  })
  return (
    <Page title={title}>
      <div className="mb-6 flex flex-wrap gap-3">
        <Segmented
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
          options={[{ value: '', label: 'All' }, ...Object.entries(STATUSES).map(([value, s]) => ({ value: value as EnquiryStatus, label: s.label }))]}
        />
        <div className="relative min-w-52 flex-1">
          <Search className="absolute top-3 left-3 size-4 text-muted" aria-hidden />
          <Input
            type="search"
            aria-label="Search enquiries"
            placeholder="Search"
            className="pl-9"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(1)
            }}
          />
        </div>
      </div>
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <Loading />
      ) : !data.items.length ? (
        <Empty title={search || status ? 'Nothing matches.' : 'No enquiries yet.'} />
      ) : (
        <>
          <ul className="divide-y divide-line border-y border-ink/80">
            {data.items.map((e) => (
              <li key={e.id}>
                <Link href={`/enquiries/${e.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-1 py-4 hover:bg-mist">
                  <span className="min-w-48 flex-1">
                    <span className="block text-lg font-semibold tracking-tight">{e.name || e.reference}</span>
                    <span className="block text-sm text-muted">{[all && e.kind_label, e.company, e.email].filter(Boolean).join(', ')}</span>
                  </span>
                  {e.files > 0 && (
                    <span className="flex items-center gap-1 text-sm text-muted">
                      <Paperclip className="size-3.5" aria-hidden /> {e.files}
                      <span className="sr-only">files</span>
                    </span>
                  )}
                  <span className="text-sm text-muted tabular-nums">{e.reference}</span>
                  <span className="w-24">
                    <Tag tone={STATUSES[e.status].tone}>{STATUSES[e.status].label}</Tag>
                  </span>
                  <span className="w-24 text-right text-sm text-muted">{formatAgo(e.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={data.page} pages={data.pages} onPage={setPage} />
        </>
      )}
    </Page>
  )
}
