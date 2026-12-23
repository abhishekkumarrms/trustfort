import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  back?: { href: string; label: string }
  actions?: ReactNode
  note?: ReactNode
  children: ReactNode
  wide?: boolean
}

export function Page({ title, back, actions, note, children, wide }: Props) {
  return (
    <div className={cn('mx-auto animate-in px-5 pt-8 pb-24 sm:px-8 lg:px-12 lg:pt-12', wide ? 'max-w-[1500px]' : 'max-w-6xl')}>
      <title>{`${title} | TrustFort Admin`}</title>
      {back && (
        <Link href={back.href} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-4xl break-words sm:text-5xl">{title}</h1>
          {note && <div className="mt-3 text-muted">{note}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages < 2) return null
  const button = 'h-9 rounded-sm px-3 font-semibold hover:bg-mist disabled:pointer-events-none disabled:opacity-30'
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
      <button type="button" className={button} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="text-muted">
        Page {page} of {pages}
      </span>
      <button type="button" className={button} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  )
}
