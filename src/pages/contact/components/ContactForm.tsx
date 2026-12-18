import { useState, type ChangeEvent, type FormEvent } from 'react'
import { CONTACT, MAX_FILE_MB, type ContactPath, type Field } from '../contact.data'
import { submitContact } from '../submitContact'
import Style from './ContactForm.module.css'

type Status =
  | { state: 'idle' }
  | { state: 'sending' }
  | { state: 'sent' }
  | { state: 'email' }
  | { state: 'error' }

const Required = () => (
  <span className={Style.req} aria-hidden="true">
    {' '}
    *
  </span>
)

/** File picker in the site's style: the native input covers the box, so click, keyboard and drag-and-drop all work. */
function FileField({ field, id }: { field: Field; id: string }) {
  const [names, setNames] = useState<string[]>([])

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const files = Array.from(input.files ?? [])
    const tooBig = files.find((f) => f.size > MAX_FILE_MB * 1024 * 1024)
    input.setCustomValidity(tooBig ? `“${tooBig.name}” is larger than ${MAX_FILE_MB} MB.` : '')
    if (tooBig) input.reportValidity()
    setNames(files.map((f) => f.name))
  }

  return (
    <div className={`${Style.field} ${Style.wide} ${Style.file_field}`}>
      <span className={Style.label} id={`${id}-label`}>
        {field.label}
        {field.required && <Required />}
      </span>
      <div className={names.length ? `${Style.drop} ${Style.drop_filled}` : Style.drop}>
        <input
          id={id}
          className={Style.file_input}
          type="file"
          name={field.name}
          accept={field.accept}
          multiple={field.multiple}
          required={field.required}
          aria-labelledby={`${id}-label`}
          aria-describedby={field.hint ? `${id}-hint` : undefined}
          onChange={onChange}
        />
        <span className={Style.drop_button} aria-hidden="true">
          {field.multiple ? 'Choose files' : 'Choose file'}
        </span>
        <span className={Style.drop_names} aria-hidden="true">
          {names.length ? names.join(', ') : 'or drop it here'}
        </span>
      </div>
      {field.hint && (
        <span className={Style.hint} id={`${id}-hint`}>
          {field.hint}
        </span>
      )}
    </div>
  )
}

function FieldControl({ field, id }: { field: Field; id: string }) {
  const common = {
    id,
    name: field.name,
    required: field.required,
    autoComplete: field.autoComplete,
  }

  switch (field.type) {
    case 'select':
      return (
        <select {...common} className={Style.select} defaultValue={field.prompt ? '' : field.options?.[0]}>
          {field.prompt && (
            <option value="" disabled>
              {field.prompt}
            </option>
          )}
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )
    case 'textarea':
      return <textarea {...common} className={Style.textarea} rows={5} placeholder={field.placeholder} />
    default:
      return (
        <input
          {...common}
          className={Style.input}
          type={field.type}
          placeholder={field.placeholder}
          min={field.type === 'number' ? 0 : undefined}
          inputMode={field.type === 'number' ? 'numeric' : undefined}
        />
      )
  }
}

export function ContactForm({ path }: { path: ContactPath }) {
  const [status, setStatus] = useState<Status>({ state: 'idle' })
  const { form } = path

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const element = event.currentTarget
    if (!element.reportValidity()) return
    setStatus({ state: 'sending' })
    try {
      const result = await submitContact(path, element)
      setStatus({ state: result })
      if (result === 'sent') element.reset()
    } catch {
      setStatus({ state: 'error' })
    }
  }

  const message = {
    idle: '',
    sending: 'Sending…',
    sent: 'Thank you — your submission has reached the TrustFort team.',
    email: 'Your email app should open with the details ready to send. Please attach any files you selected before sending.',
    error: `Something went wrong while sending. Please try again, or write to ${CONTACT.email}.`,
  }[status.state]

  return (
    <form className={Style.form} onSubmit={handleSubmit}>
      <div className={Style.grid}>
        {form.fields.map((field) => {
          const id = `${path.id}-${field.name}`
          if (field.type === 'file') return <FileField key={field.name} field={field} id={id} />
          return (
            <div key={field.name} className={field.wide ? `${Style.field} ${Style.wide}` : Style.field}>
              <label className={Style.label} htmlFor={id}>
                {field.label}
                {field.required && <Required />}
              </label>
              <FieldControl field={field} id={id} />
            </div>
          )
        })}
      </div>

      <label className={Style.consent}>
        <input className={Style.checkbox} type="checkbox" name="consent" value="yes" required />
        <span>
          {form.consent}
          <Required />
        </span>
      </label>

      <div className={Style.actions}>
        <button type="submit" className={Style.submit} disabled={status.state === 'sending'}>
          {status.state === 'sending' ? 'Sending…' : form.submit}
        </button>
        <p
          className={status.state === 'error' ? `${Style.status} ${Style.status_error}` : Style.status}
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      </div>
    </form>
  )
}
