import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Input } from './ui/input'

interface FrameProps {
  id?: string
  label: string
  help?: string
  error?: string
  required?: boolean
  className?: string
  /** Set when the control is a group rather than one labelled element. */
  group?: boolean
  children: ReactNode
}

/** Label, control, help and error, wired together for screen readers. */
export function Frame({ id, label, help, error, required, className, group, children }: FrameProps) {
  const text = (
    <>
      {label}
      {required && (
        <span className="text-brand" aria-hidden>
          {' '}
          *
        </span>
      )}
    </>
  )
  return (
    <div className={className} {...(group && { role: 'group', 'aria-labelledby': `${id}-label`, 'aria-describedby': `${id}-note` })}>
      {group ? (
        <p id={`${id}-label`} className="mb-1.5 text-sm font-semibold">
          {text}
        </p>
      ) : (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
          {text}
        </label>
      )}
      {children}
      <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('mt-1.5 text-sm empty:hidden', error ? 'font-medium text-brand' : 'text-muted')}>
        {error ?? help}
      </p>
    </div>
  )
}

export function TextField({ label, help, error, className, ...props }: ComponentProps<'input'> & { label: string; help?: string; error?: string }) {
  const id = useId()
  return (
    <Frame id={id} label={label} help={help} error={error} className={className}>
      <Input id={id} aria-invalid={Boolean(error)} aria-describedby={`${id}-note`} {...props} />
    </Frame>
  )
}
