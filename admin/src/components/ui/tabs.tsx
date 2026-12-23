'use client'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface Props<T extends string> {
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  className?: string
}

/** The ruled, squared tabs from the website, with the black marker that slides to the choice. */
export function Segmented<T extends string>({ label, value, onChange, options, className }: Props<T>) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const [marker, setMarker] = useState({ left: 0, width: 0 })

  useLayoutEffect(() => {
    const place = () => {
      const active = box.current?.querySelector<HTMLElement>('[data-active]')
      if (active) setMarker({ left: active.offsetLeft, width: active.offsetWidth })
    }
    place()
    const observer = new ResizeObserver(place)
    if (box.current) observer.observe(box.current)
    return () => observer.disconnect()
  }, [value, options])

  return (
    <div
      ref={box}
      role="radiogroup"
      aria-label={label}
      className={cn('relative inline-flex max-w-full overflow-x-auto rounded-sm border border-ink/15', className)}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 bg-ink transition-[left,width] duration-300 ease-site"
        style={marker}
      />
      {options.map((o) => (
        <label
          key={o.value}
          data-active={o.value === value ? '' : undefined}
          className={cn(
            'relative flex h-9 cursor-pointer items-center px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-current',
            o.value === value ? 'text-white' : 'hover:bg-mist',
          )}
        >
          <input type="radio" name={id} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  )
}
