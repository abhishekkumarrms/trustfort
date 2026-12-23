'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { API, api } from '@/lib/api'
import { formatBytes, formatDate } from '@/lib/utils'
import { useConfirm } from '../confirm'
import { Page } from '../page'
import { Frame } from '../text-field'
import { Button } from '../ui/button'
import { ErrorState, Loading } from '../ui/feedback'
import { Select, Textarea } from '../ui/input'
import { KINDS, STATUSES, type EnquiryRow } from './list'

interface Enquiry extends Omit<EnquiryRow, 'files'> {
  answers: { name: string; label: string; type: string; value: string }[]
  files: { id: string; label: string; filename: string; size: number }[]
  notes: { id: string; user: string; text: string; created_at: string }[]
}

export function EnquiryDetail({ id }: { id: string }) {
  const key = ['enquiry', id]
  const client = useQueryClient()
  const router = useRouter()
  const confirm = useConfirm()
  const [note, setNote] = useState('')
  const { data, error, refetch } = useQuery({ queryKey: key, queryFn: () => api<Enquiry>(`/enquiries/${id}`) })
  const keep = (next: Enquiry) => {
    client.setQueryData(key, next)
    client.invalidateQueries({ queryKey: ['enquiries'] })
  }
  const status = useMutation({
    mutationFn: (value: string) => api<Enquiry>(`/enquiries/${id}`, { method: 'PATCH', body: { status: value } }),
    onSuccess: (next) => {
      keep(next)
      toast('Status changed.')
    },
  })
  const addNote = useMutation({
    mutationFn: () => api<Enquiry>(`/enquiries/${id}/notes`, { body: { text: note } }),
    onSuccess: (next) => {
      keep(next)
      setNote('')
    },
  })
  const remove = useMutation({
    mutationFn: () => api(`/enquiries/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['enquiries'] })
      toast('Enquiry deleted.')
      router.replace(`/enquiries/${data!.kind}`)
    },
  })
  if (error) return <Page title="Enquiry"><ErrorState error={error} retry={() => refetch()} /></Page>
  if (!data) return <Page title="Enquiry"><Loading /></Page>
  return (
    <Page title={data.name || data.reference} back={{ href: `/enquiries/${data.kind}`, label: KINDS[data.kind] ?? data.kind_label }} note={`${data.kind_label} ${data.reference}, received ${formatDate(data.created_at)}`}>
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <dl className="border-t border-ink/80">
          {data.answers
            .filter((a) => a.value)
            .map((a) => (
              <div key={a.name} className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[12rem_1fr]">
                <dt className="text-muted">{a.label}</dt>
                <dd className="font-medium break-words whitespace-pre-line">
                  <Answer {...a} />
                </dd>
              </div>
            ))}
          {data.files.length > 0 && (
            <div className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[12rem_1fr]">
              <dt className="text-muted">Files</dt>
              <dd className="space-y-2">
                {data.files.map((f) => (
                  <a key={f.id} href={`${API}/enquiries/${id}/files/${f.id}`} className="flex items-center gap-2 font-medium underline-offset-4 hover:underline">
                    <Download className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 break-all">{f.filename}</span>
                    <span className="shrink-0 text-sm text-muted">{formatBytes(f.size)}</span>
                  </a>
                ))}
              </dd>
            </div>
          )}
        </dl>
        <aside className="space-y-8">
          <Frame id="status" label="Status">
            <Select id="status" value={data.status} disabled={status.isPending} onChange={(e) => status.mutate(e.target.value)}>
              {Object.entries(STATUSES).map(([value, s]) => (
                <option key={value} value={value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Frame>
          <section>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (note.trim()) addNote.mutate()
              }}
            >
              <Frame id="note" label="Notes" help="Only your team can see these.">
                <Textarea id="note" aria-describedby="note-note" value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} />
              </Frame>
              <Button type="submit" size="sm" className="mt-3" busy={addNote.isPending} disabled={!note.trim()}>
                Add note
              </Button>
            </form>
            <ul className="mt-5 divide-y divide-line">
              {data.notes.map((n) => (
                <li key={n.id} className="py-3">
                  <p className="break-words whitespace-pre-line">{n.text}</p>
                  <p className="mt-1 text-sm text-muted">
                    {n.user}, {formatDate(n.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <Button
            variant="ghost"
            className="-ml-5 text-brand"
            busy={remove.isPending}
            onClick={async () => {
              if (await confirm({ title: 'Delete this enquiry?', text: 'The answers, files and notes are removed for good.', action: 'Delete', danger: true })) remove.mutate()
            }}
          >
            Delete enquiry
          </Button>
        </aside>
      </div>
    </Page>
  )
}

function Answer({ type, value }: { type: string; value: string }) {
  const style = 'underline underline-offset-4 hover:text-brand'
  if (type === 'email') return <a href={`mailto:${value}`} className={style}>{value}</a>
  if (type === 'phone') return <a href={`tel:${value.replace(/[^\d+]/g, '')}`} className={style}>{value}</a>
  if (type === 'url' && /^https?:\/\//.test(value)) return <a href={value} target="_blank" rel="noreferrer noopener" className={style}>{value}</a>
  if (type === 'date') return formatDate(value, false)
  return value
}
