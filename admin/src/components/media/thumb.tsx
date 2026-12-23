import { FileText, Film, ImageIcon, Loader2 } from 'lucide-react'
import type { Media } from '@/lib/types'
import { cn } from '@/lib/utils'
import { isBusy } from './use-media'

export function Thumb({ media, className, contain }: { media?: Media | null; className?: string; contain?: boolean }) {
  const Icon = media?.kind === 'video' ? Film : media?.kind === 'document' ? FileText : ImageIcon
  return (
    <div
      className={cn(
        'relative grid place-items-center overflow-hidden rounded-sm',
        // white logos need something to sit on
        contain ? 'bg-[repeating-conic-gradient(#d9d9de_0_25%,#ececf0_0_50%)] bg-size-[16px_16px]' : 'bg-mist',
        className,
      )}
    >
      {media?.thumbnail ? (
        <img src={media.thumbnail} alt={media.alt} loading="lazy" className={cn('size-full', contain ? 'object-contain p-2' : 'object-cover')} />
      ) : (
        <Icon className="size-6 text-ink/30" aria-hidden />
      )}
      {isBusy(media) && (
        <span className="absolute inset-0 grid place-items-center bg-night/50 text-white">
          <Loader2 className="size-5 animate-spin" aria-label="Processing" />
        </span>
      )}
    </div>
  )
}
