'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { API, api } from '@/lib/api'
import type { Media } from '@/lib/types'
import { formatBytes, formatDate, formatDuration } from '@/lib/utils'
import { useAccount } from '../account'
import { useConfirm } from '../confirm'
import { Frame, TextField } from '../text-field'
import { Button } from '../ui/button'
import { Switch } from '../ui/controls'
import { Dialog } from '../ui/dialog'
import { ErrorState, Loading } from '../ui/feedback'
import { Select, Textarea } from '../ui/input'
import { useFolders } from './library'
import { Thumb } from './thumb'
import { ACCEPT, isArtwork, isBusy, useMedia, useUpload } from './use-media'

const PROFILE: Record<string, string> = { desktop: 'Desktop', mobile: 'Mobile', poster: 'Still image', document: 'Document' }

export function MediaDetails({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error } = useMedia(id)
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} side title="File details">
      {error ? <ErrorState error={error} /> : data ? <Details key={data.id} media={data} onClose={onClose} /> : <Loading />}
    </Dialog>
  )
}

function Details({ media, onClose }: { media: Media; onClose: () => void }) {
  const { can } = useAccount()
  const client = useQueryClient()
  const confirm = useConfirm()
  const folders = useFolders()
  const input = useRef<HTMLInputElement>(null)
  const [alt, setAlt] = useState(media.alt)
  const [name, setName] = useState(media.filename)
  const [folder, setFolder] = useState(media.folder?.id ?? '')
  const replace = useUpload()
  const refresh = () => client.invalidateQueries({ queryKey: ['media'] })

  const save = useMutation({
    mutationFn: (body: object) => api<Media>(`/media/${media.id}`, { method: 'PATCH', body }),
    onSuccess: (next) => {
      setName(next.filename)
      refresh()
      toast('Saved.')
    },
  })
  const remove = useMutation({
    mutationFn: () => api(`/media/${media.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      onClose()
      client.removeQueries({ queryKey: ['media', 'item', media.id] })
      client.invalidateQueries({ queryKey: ['media', 'list'] })
      client.invalidateQueries({ queryKey: ['media', 'folders'] })
      toast('File deleted.')
    },
  })
  const retry = useMutation({
    mutationFn: () => api('/hero/process', { body: { media_id: media.id } }),
    onSuccess: refresh,
  })
  const dirty = alt !== media.alt || name !== media.filename || folder !== (media.folder?.id ?? '')

  return (
    <div className="space-y-6">
      {media.kind === 'video' && media.public ? (
        <video key={media.public.url} src={media.public.url} poster={media.public.poster ?? undefined} controls playsInline preload="none" className="aspect-video w-full rounded-sm bg-night" />
      ) : (
        <Thumb media={media} contain={isArtwork(media)} className="aspect-video w-full" />
      )}
      {media.status === 'failed' && (
        <div role="alert" className="space-y-3 border-l-2 border-brand pl-4">
          <p className="font-medium">{media.error ?? 'This video could not be processed.'}</p>
          <Button size="sm" variant="outline" busy={retry.isPending} onClick={() => retry.mutate()}>
            Try again
          </Button>
        </div>
      )}
      {isBusy(media) && <p role="status" className="font-medium">Preparing this video for the website.</p>}

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate({ alt, filename: name, folder_id: folder || null })
        }}
      >
        {media.kind !== 'document' && (
          <Frame id="alt" label="Alternative text" help="Describe what the picture shows.">
            <Textarea id="alt" aria-describedby="alt-note" value={alt} maxLength={300} onChange={(e) => setAlt(e.target.value)} />
          </Frame>
        )}
        <TextField label="File name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Frame id="folder" label="Folder">
          <Select id="folder" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="">No folder</option>
            {folders.data?.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
        </Frame>
        <Button type="submit" busy={save.isPending} disabled={!dirty || !name.trim()}>
          Save
        </Button>
      </form>

      {media.kind === 'document' && (
        <div className="flex items-center justify-between gap-4 border-y border-line py-4">
          <label htmlFor="public">
            <span className="block font-semibold">Public link</span>
            <span className="text-sm text-muted">{media.is_public ? 'Anyone with the link can open it.' : 'Only people signed in here can open it.'}</span>
          </label>
          <Switch id="public" checked={media.is_public} disabled={save.isPending} onCheckedChange={(is_public) => save.mutate({ is_public })} />
        </div>
      )}
      {media.kind === 'document' && media.public && (
        <a href={media.public.url} target="_blank" rel="noreferrer" className="block text-sm break-all underline underline-offset-4">
          {media.public.url}
        </a>
      )}
      {media.kind === 'video' && media.status === 'ready' && <SlowedCopy media={media} />}

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
        <Fact name="Uploaded">{formatDate(media.created_at)}</Fact>
        <Fact name="Original">
          {formatBytes(media.size)}
          {media.width && `, ${media.width} × ${media.height}`}
          {media.duration && `, ${formatDuration(media.duration)}`}
        </Fact>
        {media.kind !== 'document' &&
          media.variants.map((v) => (
            <Fact key={`${v.profile}${v.mime}`} name={PROFILE[v.profile] ?? 'Web version'}>
              {v.mime.split('/')[1].replace('+xml', '').toUpperCase()}, {v.width} × {v.height}, {formatBytes(v.size)}
            </Fact>
          ))}
        <Fact name="Used in">{media.usage?.length ? media.usage.map((u) => u.name).join(', ') : 'Not used'}</Fact>
      </dl>

      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <Button asChild variant="outline" size="sm">
          <a href={`${API}/media/${media.id}/original`}>Download original</a>
        </Button>
        {can('media.manage') && (
          <>
            <Button variant="outline" size="sm" busy={replace.isPending} onClick={() => input.current?.click()}>
              {replace.progress === null ? 'Replace' : `${Math.round(replace.progress * 100)}%`}
            </Button>
            <input
              ref={input}
              type="file"
              hidden
              accept={ACCEPT[media.kind]}
              aria-label="Replacement file"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                if (media.usage?.length && !(await confirm({ title: 'Replace this file?', text: 'It changes everywhere the file is used, including live pages.', action: 'Replace' }))) return
                replace.mutate({ file, replace: media.id }, { onSuccess: () => toast('File replaced.') })
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              className="text-brand"
              busy={remove.isPending}
              onClick={async () => {
                if (await confirm({ title: 'Delete this file?', text: 'This cannot be undone.', action: 'Delete', danger: true })) remove.mutate()
              }}
            >
              Delete
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

const Fact = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd>{children}</dd>
  </>
)

function SlowedCopy({ media }: { media: Media }) {
  const client = useQueryClient()
  const [speed, setSpeed] = useState('0.5')
  const make = useMutation({
    mutationFn: () => api(`/media/${media.id}/slowed-copy`, { body: { speed: Number(speed) } }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['media', 'list'] })
      toast('The copy is being prepared. It will appear in the library.')
    },
  })
  return (
    <div className="border-y border-line py-4">
      <Frame id="speed" label="Make a copy at another speed">
        <div className="flex gap-2">
          <Select id="speed" value={speed} onChange={(e) => setSpeed(e.target.value)}>
            {['0.25', '0.5', '0.75', '1.25', '1.5', '2'].map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </Select>
          <Button variant="outline" busy={make.isPending} onClick={() => make.mutate()}>
            Create copy
          </Button>
        </div>
      </Frame>
    </div>
  )
}
