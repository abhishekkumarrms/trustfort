'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FolderPlus, Trash2 } from 'lucide-react'
import { notFound, useParams } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { useAccount } from '@/components/account'
import { useConfirm } from '@/components/confirm'
import { MediaDetails } from '@/components/media/details'
import { Library, useFolders } from '@/components/media/library'
import { UploadZone } from '@/components/media/upload-zone'
import type { MediaKind } from '@/components/media/use-media'
import { Page } from '@/components/page'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { api } from '@/lib/api'

const TITLES: Record<string, string> = { image: 'Image library', video: 'Video library', document: 'Document library' }

export default function MediaPage() {
  const { kind } = useParams<{ kind: MediaKind }>()
  if (!TITLES[kind]) notFound()
  return <MediaLibrary key={kind} kind={kind} />
}

function MediaLibrary({ kind }: { kind: MediaKind }) {
  const { can } = useAccount()
  const client = useQueryClient()
  const confirm = useConfirm()
  const folders = useFolders()
  const [folder, setFolder] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)
  const current = folders.data?.find((f) => f.id === folder)
  const refresh = () => client.invalidateQueries({ queryKey: ['media'] })
  const remove = useMutation({
    mutationFn: () => api(`/media/folders/${folder}`, { method: 'DELETE' }),
    onSuccess: () => {
      setFolder('')
      refresh()
      toast('Folder deleted. Its files are still in the library.')
    },
  })
  return (
    <Page
      title={TITLES[kind]}
      note={kind === 'document' && 'Documents stay private until you turn on a public link.'}
      actions={
        <>
          {current && can('media.manage') && (
            <Button
              variant="ghost"
              busy={remove.isPending}
              onClick={async () => {
                if (await confirm({ title: `Delete the folder “${current.name}”?`, text: 'The files inside are kept.', action: 'Delete folder', danger: true })) remove.mutate()
              }}
            >
              <Trash2 /> Delete folder
            </Button>
          )}
          <Button variant="outline" onClick={() => setNaming(true)}>
            <FolderPlus /> New folder
          </Button>
        </>
      }
    >
      <UploadZone kinds={[kind]} multiple folder={current?.id} className="mb-8" onUploaded={(m) => kind === 'video' && setOpen(m.id)} />
      <Library kind={kind} folder={folder} onFolder={setFolder} onPick={(m) => setOpen(m.id)} />
      {open && <MediaDetails id={open} onClose={() => setOpen(null)} />}
      {naming && (
        <FolderDialog
          onClose={() => setNaming(false)}
          onCreated={(id) => {
            refresh()
            setFolder(id)
            setNaming(false)
          }}
        />
      )}
    </Page>
  )
}

function FolderDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('')
  const create = useMutation({ mutationFn: () => api<{ id: string }>('/media/folders', { body: { name } }), meta: { quiet: true }, onSuccess: (f) => onCreated(f.id) })
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()} title="New folder">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) create.mutate()
        }}
      >
        <TextField label="Name" autoFocus maxLength={80} value={name} error={create.error?.message} onChange={(e) => setName(e.target.value)} />
        <div className="mt-6 flex justify-end">
          <Button type="submit" busy={create.isPending} disabled={!name.trim()}>
            Create folder
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
