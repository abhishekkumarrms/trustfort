import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { fileProblem, inputProps, readAnswers, startingAnswers, visibleFields, type FormConfig, type FormField } from './logic'
import Style from './FormView.module.css'

/* Used by the website and by the admin preview (admin/src/shared). Keep both copies the same; a test checks it. */

interface Props {
  form: FormConfig
  /** Messages from the API, by field key. */
  errors?: Record<string, string>
  busy?: boolean
  /** Shown beside the button once something has happened. */
  message?: string
  failed?: boolean
  /** Extra checks before the button. */
  guard?: ReactNode
  /** Values for hidden fields that record something about the visit. */
  hidden?: (source: string) => string
  onSubmit: (form: HTMLFormElement) => void
}

/** A contact form drawn from its published settings. */
export function FormView({ form, errors = {}, busy, message, failed, guard, hidden, onSubmit }: Props) {
  const [answers, setAnswers] = useState(() => startingAnswers(form.fields))
  const read = (event: FormEvent<HTMLFormElement>) => setAnswers(readAnswers(form.fields, event.currentTarget))
  const fields = visibleFields(form.fields, answers)

  return (
    <form
      className={Style.form}
      onChange={read}
      onSubmit={(event) => {
        event.preventDefault()
        if (event.currentTarget.reportValidity()) onSubmit(event.currentTarget)
      }}
    >
      {fields.map((field) => {
        if (field.type === 'hidden') return <HiddenField key={field.id} field={field} read={hidden} />
        const id = `${form.slug}-${field.key}`
        return <FieldRow key={field.id} field={field} id={id} error={errors[field.key]} answered={answers[field.id] ?? []} />
      })}

      {form.consent && (
        <label className={Style.consent}>
          <input className={Style.checkbox} type="checkbox" name="consent" value="yes" required />
          <span>
            {form.consent}
            <Required />
          </span>
        </label>
      )}

      {guard}

      <div className={Style.actions}>
        <button type="submit" className={Style.submit} disabled={busy}>
          {busy ? 'Sending…' : form.submit_label}
        </button>
        <p className={failed ? `${Style.status} ${Style.status_error}` : Style.status} role="status" aria-live="polite">
          {message}
        </p>
      </div>
    </form>
  )
}

export function HiddenField({ field, read }: { field: FormField; read?: (source: string) => string }) {
  const source = field.validation.source ?? 'fixed'
  return <input type="hidden" name={field.key} value={source === 'fixed' ? field.default : (read?.(source) ?? '').slice(0, 300)} />
}

const Required = () => (
  <span aria-hidden="true">
    {' '}
    *
  </span>
)

interface FieldProps {
  field: FormField
  id: string
  error?: string
}

function FieldRow({ field, id, error, answered }: FieldProps & { answered: string[] }) {
  const notes = (
    <>
      {field.help && (
        <span className={Style.hint} id={`${id}-hint`}>
          {field.help}
        </span>
      )}
      {error && (
        <span className={Style.field_error} id={`${id}-error`}>
          {error}
        </span>
      )}
    </>
  )
  const label = (
    <>
      {field.label}
      {field.required && <Required />}
    </>
  )
  const describedBy = [field.help && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  const invalid = error ? true : undefined

  if (field.type === 'file')
    return (
      <div className={`${Style.field} ${Style.still}`}>
        <span className={Style.label} id={`${id}-label`}>
          {label}
        </span>
        <FilePicker field={field} id={id} describedBy={describedBy} />
        {notes}
      </div>
    )

  if (field.type === 'radio' || field.type === 'checkbox')
    return (
      <fieldset className={`${Style.field} ${Style.still}`} aria-describedby={describedBy} aria-invalid={invalid}>
        <legend className={Style.label}>{label}</legend>
        <div className={Style.choices}>
          {field.options.map((option, i) => (
            <label key={option} className={Style.choice}>
              <input
                className={field.type === 'radio' ? `${Style.checkbox} ${Style.radio}` : Style.checkbox}
                type={field.type === 'radio' ? 'radio' : 'checkbox'}
                name={field.key}
                value={option}
                defaultChecked={option === field.default}
                required={field.required && (field.type === 'radio' || (i === 0 && !answered.length))}
                onInvalid={(e) => field.type === 'checkbox' && e.currentTarget.setCustomValidity('Choose at least one.')}
                // the message belongs to the first box only; any choice clears it
                onChange={(e) => e.currentTarget.form?.querySelectorAll<HTMLInputElement>(`[name="${field.key}"]`).forEach((el) => el.setCustomValidity(''))}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        {notes}
      </fieldset>
    )

  const common = { id, name: field.key, required: field.required, 'aria-invalid': invalid, 'aria-describedby': describedBy }
  const { type, ...limits } = inputProps(field)
  // the label rests inside an empty field, so a date (which always shows its format) lifts it at once
  return (
    <div className={Style.field}>
      <label className={Style.label} htmlFor={id}>
        {label}
      </label>
      <div className={Style.line}>
        {field.type === 'select' ? (
          <select {...common} className={Style.select} defaultValue={field.default} data-filled={answered[0] ? '' : undefined}>
            {!field.default && (
              <option value="" disabled={field.required}>
                {field.placeholder || 'Select'}
              </option>
            )}
            {field.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : field.type === 'textarea' ? (
          <textarea
            {...common}
            className={Style.textarea}
            rows={5}
            placeholder={field.placeholder || ' '}
            defaultValue={field.default}
            minLength={limits.minLength}
            maxLength={limits.maxLength}
          />
        ) : (
          <input {...common} {...limits} type={type} className={Style.input} placeholder={field.placeholder || ' '} defaultValue={field.default} />
        )}
      </div>
      {notes}
    </div>
  )
}

/** The native input covers the box, so click, keyboard and drag-and-drop all work. */
function FilePicker({ field, id, describedBy }: FieldProps & { describedBy?: string }) {
  const [names, setNames] = useState<string[]>([])
  const several = (field.validation.max_files ?? 1) > 1
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const files = Array.from(input.files ?? [])
    const problem = fileProblem(field, files)
    input.setCustomValidity(problem)
    if (problem) input.reportValidity()
    setNames(files.map((f) => f.name))
  }
  return (
    <div className={names.length ? `${Style.drop} ${Style.drop_filled}` : Style.drop}>
      <input
        id={id}
        className={Style.file_input}
        type="file"
        name={field.key}
        accept={field.validation.accept?.join(',')}
        multiple={several}
        required={field.required}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy}
        onChange={onChange}
      />
      <span className={Style.drop_button} aria-hidden="true">
        {several ? 'Choose files' : 'Choose file'}
      </span>
      <span className={Style.drop_names} aria-hidden="true">
        {names.length ? names.join(', ') : 'or drop it here'}
      </span>
    </div>
  )
}
