'use client'
import { DropdownMenu as M } from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Menu({ trigger, align = 'end', children }: { trigger: ReactNode; align?: 'start' | 'end'; children: ReactNode }) {
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align={align} sideOffset={6} collisionPadding={12} className="z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-44 animate-fade rounded-md border border-line overflow-y-auto bg-white p-1 shadow-lg shadow-ink/5">
          {children}
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}

export const MenuItem = ({ className, danger, ...props }: ComponentProps<typeof M.Item> & { danger?: boolean }) => (
  <M.Item
    className={cn(
      'flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-sm font-medium outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-mist [&_svg]:size-4',
      danger && 'text-brand',
      className,
    )}
    {...props}
  />
)
