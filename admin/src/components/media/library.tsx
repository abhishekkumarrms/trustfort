'use client'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Check, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { api, query } from '@/lib/api'
import type { Media, Paged } from '@/lib/types'
import { cn, formatBytes, formatDuration } from '@/lib/utils'
import { Pager } from '../page'
import { Empty, ErrorState, Skeleton, Tag } from '../ui/feedback'
import { Input, Select } from '../ui/input'
import { Thumb } from './thumb'
import { isArtwork, isBusy, type MediaKind } from './use-media'

export interface Folder {
  id: string
  name: string
  count: number
}

export const useFolders = () =>
  useQuery({ queryKey: ['media', 'folders'], queryFn: () => api<{ items: Folder[] }>('/media/folders').then((r) => r.items) })

interface Props {
  kind?: MediaKind
  folder: string
  onFolder: (folder: string) => void
  onPick: (media: Media) => void
  selected?: string[]
  compact?: boolean
}

export function Library({ kind, folder, onFolder, onPick, selected = [], compact }: Props) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const search = useDeferredValue(q)
  const folders = useFolders()
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['media', 'list', kind, folder, search, sort, page],
    queryFn: () => api<Paged<Media>>(`/media${query({ kind, folder, q: search, sort, page, size: compact ? 24 : 40 })}`),
    placeholderData: keepPreviousData,
    refetchInterval: (state) => (state.state.data?.items.some(isBusy) ? 3000 : false),
  })
  const change = (apply: () => void) => {
    apply()
    setPage(1)
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-52 flex-1">
          <Search className="absolute top-3 left-3 size-4 text-muted" aria-hidden />
          <Input type="search" aria-label="Search files" placeholder="Search" className="pl-9" value={q} onChange={(e) => change(() => setQ(e.target.value))} />
        </div>
        <Select aria-label="Folder" className="w-auto" value={folder} onChange={(e) => change(() => onFolder(e.target.value))}>
          <option value="">All folders</option>
          <option value="none">No folder</option>
          {folders.data?.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Sort" className="w-auto" value={sort} onChange={(e) => change(() => setSort(e.target.value))}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name</option>
          <option value="largest">Largest first</option>
        </Select>
      </div>
      {error ? (
        <ErrorState error={error} retry={() => refetch()} />
      ) : !data ? (
        <div role="status" aria-label="Loading" className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-4">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/3]" />
          ))}
        </div>
      ) : !data.items.length ? (
        <Empty title={search ? 'No files match your search.' : 'No files here yet.'} />
      ) : (
        <ul className={cn('grid gap-x-4 gap-y-6 transition-opacity', isPlaceholderData && 'opacity-50', compact ? 'grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]')}>
          {data.items.map((m) => {
            const chosen = selected.includes(m.id)
            return (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m)} aria-pressed={selected.length ? chosen : undefined} className="group block w-full text-left">
                  <span className="relative block">
                    <Thumb media={m} contain={isArtwork(m)} className={cn('aspect-[4/3] outline-offset-2 transition-[outline-color] outline-transparent group-hover:outline-ink/30', chosen && 'outline-2 outline-ink!')} />
                    {chosen && (
                      <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-ink text-white">
                        <Check className="size-3.5" />
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block truncate text-sm font-semibold">{m.filename}</span>
                  <span className="block text-sm text-muted">
                    {m.status === 'failed' ? <Tag tone="alert">Failed</Tag> : isBusy(m) ? 'Processing' : m.duration ? formatDuration(m.duration) : m.width && !compact ? `${m.width} × ${m.height}` : formatBytes(m.size)}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {data && <Pager page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  )
}
