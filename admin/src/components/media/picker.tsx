'use client'
import { useState } from 'react'
import type { Media } from '@/lib/types'
import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { Segmented } from '../ui/tabs'
import { Library } from './library'
import { UploadZone } from './upload-zone'
import type { MediaKind } from './use-media'

const TITLES: Record<MediaKind, string> = { image: 'Choose an image', video: 'Choose a video', document: 'Choose a document' }

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  kinds: MediaKind[]
  /** More than one allows several files to be added together. */
  max?: number
  onChoose: (media: Media[]) => void
}

export function MediaPicker({ open, onOpenChange, kinds, max = 1, onChoose }: Props) {
  const [kind, setKind] = useState(kinds[0])
  const [folder, setFolder] = useState('')
  const [chosen, setChosen] = useState<Media[]>([])

  const finish = (media: Media[]) => {
    onChoose(media)
    setChosen([])
    onOpenChange(false)
  }
  const pick = (m: Media) => {
    if (max === 1) return finish([m])
    setChosen((list) => (list.some((c) => c.id === m.id) ? list.filter((c) => c.id !== m.id) : list.length < max ? [...list, m] : list))
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setChosen([])
        onOpenChange(next)
      }}
      title={kinds.length > 1 ? 'Choose files' : TITLES[kind]}
      className="max-w-4xl"
      footer={
        max > 1 && (
          <>
            <span className="mr-auto self-center text-sm text-muted">
              {chosen.length} of {max} chosen
            </span>
            <Button disabled={!chosen.length} onClick={() => finish(chosen)}>
              Add
            </Button>
          </>
        )
      }
    >
      {kinds.length > 1 && (
        <Segmented
          label="File type"
          className="mb-5"
          value={kind}
          onChange={setKind}
          options={kinds.map((k) => ({ value: k, label: k === 'image' ? 'Images' : 'Videos' }))}
        />
      )}
      <UploadZone kinds={[kind]} multiple={max > 1} folder={folder === 'none' ? null : folder} onUploaded={pick} className="mb-6" />
      <Library key={kind} kind={kind} folder={folder} onFolder={setFolder} onPick={pick} selected={chosen.map((c) => c.id)} compact />
    </Dialog>
  )
}
