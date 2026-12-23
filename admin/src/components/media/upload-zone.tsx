'use client'
import { Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ApiError } from '@/lib/api'
import type { Media } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ACCEPT, useUpload, type MediaKind } from './use-media'

const HINT: Record<MediaKind, string> = {
  image: 'JPG, PNG, WebP, AVIF or SVG, up to 25 MB',
  video: 'MP4 or MOV, up to 400 MB and 3 minutes',
  document: 'PDF or Office files, up to 25 MB',
}

interface Props {
  kinds: MediaKind[]
  multiple?: boolean
  folder?: string | null
  onUploaded?: (media: Media) => void
  className?: string
}

export function UploadZone({ kinds, multiple, folder, onUploaded, className }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [queue, setQueue] = useState<{ at: number; of: number } | null>(null)
  const { mutateAsync, progress } = useUpload()

  const send = async (files: File[]) => {
    const list = multiple ? files : files.slice(0, 1)
    for (const [i, file] of list.entries()) {
      setQueue({ at: i + 1, of: list.length })
      try {
        onUploaded?.(await mutateAsync({ file, folder }))
      } catch (e) {
        // the message itself is shown by the shared error handler
        if (e instanceof ApiError && e.status === 401) break
        if (list.length > 1) toast.error(`${file.name} was not uploaded.`)
      }
    }
    setQueue(null)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (!queue) send([...e.dataTransfer.files])
      }}
      className={cn('relative', className)}
    >
      <button
        type="button"
        disabled={Boolean(queue)}
        onClick={() => input.current?.click()}
        className={cn(
          'flex w-full flex-col items-center justify-center gap-1.5 rounded-sm border border-dashed border-ink/25 px-4 py-6 text-center transition-colors hover:border-ink hover:bg-mist',
          over && 'border-brand bg-mist',
        )}
      >
        <Upload className="size-5" aria-hidden />
        <span className="font-semibold">
          {queue ? (progress === 1 ? 'Checking the file' : 'Uploading') : multiple ? 'Upload files' : 'Upload a file'}
          {queue && queue.of > 1 && ` ${queue.at} of ${queue.of}`}
        </span>
        {!queue && <span className="text-sm text-muted">{kinds.map((k) => HINT[k]).join('. ')}</span>}
      </button>
      {queue && (
        <div role="progressbar" aria-label="Upload" aria-valuenow={Math.round((progress ?? 0) * 100)} className="absolute inset-x-0 bottom-0 h-1 bg-line">
          <div className="h-full bg-brand transition-[width]" style={{ width: `${(progress ?? 0) * 100}%` }} />
        </div>
      )}
      <input
        ref={input}
        type="file"
        hidden
        multiple={multiple}
        accept={kinds.map((k) => ACCEPT[k]).join(',')}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ''
          if (files.length) send(files)
        }}
      />
    </div>
  )
}
