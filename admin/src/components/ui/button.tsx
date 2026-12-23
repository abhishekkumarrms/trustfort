import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-sm font-semibold whitespace-nowrap transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-ink text-white hover:bg-brand',
        outline: 'border border-ink/20 bg-white hover:border-ink',
        ghost: 'hover:bg-ink/5',
        danger: 'bg-brand text-white hover:bg-brand-dark',
        link: 'h-auto! p-0! underline-offset-4 hover:underline',
      },
      size: { md: 'h-10 px-5', sm: 'h-8 px-3 text-sm', icon: 'size-9' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

interface Props extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  busy?: boolean
}

export function Button({ className, variant, size, asChild, busy, disabled, children, type = 'button', ...props }: Props) {
  const styles = cn(buttonVariants({ variant, size }), className)
  if (asChild) return <Slot.Root className={styles} {...props}>{children}</Slot.Root>
  return (
    <button type={type} className={styles} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}
