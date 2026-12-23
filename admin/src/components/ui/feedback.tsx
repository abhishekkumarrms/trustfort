import { AlertCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from './button'

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse rounded-sm bg-ink/6', className)} aria-hidden />
)

export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-5 border-y border-line py-20 text-center">
      <p className="text-xl font-semibold tracking-tight">{title}</p>
      {children}
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
  const denied = error instanceof ApiError && (error.status === 403 || error.status === 404)
  return (
    <div role="alert" className="flex flex-col items-center gap-5 border-y border-line py-20 text-center">
      <AlertCircle className="size-6 text-brand" aria-hidden />
      <p className="text-xl font-semibold tracking-tight">{message}</p>
      {retry && !denied && (
        <Button variant="outline" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  )
}

const tones = {
  live: 'before:bg-emerald-600',
  wait: 'before:bg-amber-500',
  alert: 'before:bg-brand',
  quiet: 'before:bg-ink/30',
}

export const Tag = ({ tone = 'quiet', children }: { tone?: keyof typeof tones; children: ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap before:size-1.5 before:shrink-0 before:rounded-full',
      tones[tone],
    )}
  >
    {children}
  </span>
)

export const STATUS = {
  draft: { label: 'Draft', tone: 'quiet' },
  published: { label: 'Published', tone: 'live' },
  scheduled: { label: 'Scheduled', tone: 'wait' },
  archived: { label: 'Archived', tone: 'quiet' },
} as const
