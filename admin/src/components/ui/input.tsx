import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const field =
  'w-full rounded-sm border border-ink/15 bg-white px-3 transition-colors placeholder:text-muted/60 hover:border-ink/35 focus:border-ink focus:outline-none aria-invalid:border-brand disabled:bg-mist disabled:text-muted'

export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(field, 'h-10', className)} {...props} />
)

export const Textarea = ({ className, ...props }: ComponentProps<'textarea'>) => (
  <textarea className={cn(field, 'field-sizing-content max-h-96 min-h-20 resize-y py-2', className)} {...props} />
)

export const Select = ({ className, children, ...props }: ComponentProps<'select'>) => (
  <select
    className={cn(
      field,
      'h-10 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2712%27%20height=%2712%27%20fill=%27none%27%20stroke=%27%23111%27%20stroke-width=%271.5%27%3E%3Cpath%20d=%27m2%204.5%204%204%204-4%27/%3E%3C/svg%3E")] bg-[right_0.75rem_center] bg-no-repeat pr-9',
      className,
    )}
    {...props}
  >
    {children}
  </select>
)
