import { useState } from 'react'
import { useContent } from '@/cms/store'
import { visitDetail } from '@/lib/visit'
import { FormView } from '@/shared/forms/FormView'
import type { FormConfig } from '@/shared/forms/logic'
import { submitContact, type SendError } from '../submitContact'
import { FormGuard } from './FormGuard'

type Status =
  | { state: 'idle' }
  | { state: 'sending' }
  | { state: 'sent'; reference: string }
  | { state: 'error'; error: SendError }

export function ContactForm({ form, active }: { form: FormConfig; active: boolean }) {
  const { email } = useContent('site').general
  const [status, setStatus] = useState<Status>({ state: 'idle' })
  const [opened] = useState(() => performance.now())
  // a new number after each send: a fresh form, or a fresh check
  const [sent, setSent] = useState(0)
  const [attempt, setAttempt] = useState(0)

  const send = async (element: HTMLFormElement) => {
    setStatus({ state: 'sending' })
    try {
      const { reference } = await submitContact(form, element, opened)
      setStatus({ state: 'sent', reference })
      setSent((n) => n + 1)
    } catch (error) {
      setStatus({ state: 'error', error: error as SendError })
    }
    setAttempt((n) => n + 1)
  }

  const message =
    status.state === 'sent'
      ? `Thank you. We have your details and will be in touch soon. Your reference is ${status.reference}.`
      : status.state === 'error'
        ? status.error.message || `The form could not be sent. Please try again, or write to ${email}.`
        : ''

  return (
    <FormView
      key={sent}
      form={form}
      errors={status.state === 'error' ? status.error.fields : undefined}
      busy={status.state === 'sending'}
      failed={status.state === 'error'}
      message={message}
      guard={<FormGuard active={active} attempt={attempt} />}
      hidden={visitDetail}
      onSubmit={send}
    />
  )
}
