'use client'
import { X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  className?: string
  side?: boolean
}

export function Dialog({ open, onOpenChange, title, description, children, footer, className, side }: Props) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 animate-fade bg-night/60" />
        <D.Content
          {...(!description && { 'aria-describedby': undefined })}
          className={cn(
            'fixed z-50 flex flex-col bg-white',
            side
              ? 'inset-y-0 right-0 w-full max-w-md animate-fade'
              : 'top-1/2 left-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 animate-fade rounded-lg',
            className,
          )}
        >
          <header className="flex items-start justify-between gap-6 px-6 pt-6 pb-4">
            <div>
              <D.Title className="text-2xl">{title}</D.Title>
              {description && <D.Description className="mt-2 text-muted">{description}</D.Description>}
            </div>
            <D.Close className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-sm hover:bg-ink/5" aria-label="Close">
              <X className="size-5" />
            </D.Close>
          </header>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>}
          {footer && <footer className="flex flex-wrap justify-end gap-3 border-t border-line px-6 py-4">{footer}</footer>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
