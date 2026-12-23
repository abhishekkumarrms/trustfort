'use client'
import { Checkbox as C, Slider as S, Switch as W } from 'radix-ui'
import { Check } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const Switch = ({ className, ...props }: ComponentProps<typeof W.Root>) => (
  <W.Root
    className={cn(
      'relative h-6 w-11 shrink-0 rounded-full bg-ink/20 transition-colors data-[state=checked]:bg-ink disabled:opacity-40',
      className,
    )}
    {...props}
  >
    <W.Thumb className="block size-4 translate-x-1 rounded-full bg-white transition-transform duration-200 ease-site data-[state=checked]:translate-x-6" />
  </W.Root>
)

export const Slider = ({ className, 'aria-label': label, ...props }: ComponentProps<typeof S.Root>) => (
  <S.Root className={cn('relative flex h-6 w-full touch-none items-center select-none', className)} {...props}>
    <S.Track className="relative h-px w-full grow bg-ink/25">
      <S.Range className="absolute h-px bg-ink" />
    </S.Track>
    <S.Thumb aria-label={label} className="block size-4 rounded-full border-2 border-white bg-ink shadow transition-transform hover:scale-125" />
  </S.Root>
)

export const Checkbox = ({ className, ...props }: ComponentProps<typeof C.Root>) => (
  <C.Root
    className={cn(
      'grid size-5 shrink-0 place-items-center rounded-sm border border-ink/30 bg-white hover:border-ink data-[state=checked]:border-ink data-[state=checked]:bg-ink disabled:opacity-40',
      className,
    )}
    {...props}
  >
    <C.Indicator>
      <Check className="size-3.5 text-white" strokeWidth={3} />
    </C.Indicator>
  </C.Root>
)
