'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, upload } from '@/lib/api'
import type { Media } from '@/lib/types'

export type MediaKind = Media['kind']

export const ACCEPT: Record<MediaKind, string> = {
  image: '.jpg,.jpeg,.png,.webp,.avif,.svg',
  video: '.mp4,.mov,.m4v,.webm',
  document: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx',
}

export const isBusy = (m?: Media | null) => m?.status === 'uploaded' || m?.status === 'processing'

/** Logos need to be seen whole, on something that shows white artwork. Photographs fill their frame. */
export const isArtwork = (m?: Media | null) => m?.mime === 'image/svg+xml' || (m?.mime === 'image/png' && (m.width ?? 0) <= 420)

export const mediaUrl = (m?: Media | null) => m?.public?.url ?? null

/** One library file. Checks back by itself while a video is being processed. */
export function useMedia(id: string | null | undefined) {
  return useQuery({
    queryKey: ['media', 'item', id],
    queryFn: () => api<Media>(`/media/${id}`),
    enabled: Boolean(id),
    refetchInterval: (q) => (isBusy(q.state.data) ? 2000 : false),
  })
}

export function useUpload() {
  const client = useQueryClient()
  const [progress, setProgress] = useState<number | null>(null)
  const mutation = useMutation({
    mutationFn: ({ file, folder, replace }: { file: File; folder?: string | null; replace?: string }) => {
      const form = new FormData()
      form.append('file', file)
      if (folder) form.append('folder_id', folder)
      setProgress(0)
      return upload<Media>(replace ? `/media/${replace}/replace` : '/media/upload', form, setProgress)
    },
    onSuccess: (media) => {
      client.setQueryData(['media', 'item', media.id], media)
      client.invalidateQueries({ queryKey: ['media'] })
    },
    onSettled: () => setProgress(null),
  })
  return { ...mutation, progress }
}
