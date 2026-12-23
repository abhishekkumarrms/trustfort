import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'
import { useLenis } from '@/providers/SmoothScrollContext'
import { useContent } from '@/cms/store'
import { telHref } from '@/lib/contactLinks'
import { visitDetail } from '@/lib/visit'
import { HiddenField } from '@/shared/forms/FormView'
import {
  fileProblem, firstName, guidedSteps, inputProps, readAnswers, startingAnswers, visibleFields, withName, type Answers, type FormConfig, type FormField,
} from '@/shared/forms/logic'
import { FormGuard } from '../components/FormGuard'
import { submitContact, type SendError } from '../submitContact'
import Style from './GuidedContactPage.module.css'

type Status = 'idle' | 'sending' | 'sent' | 'error'

/** The visible controls inside one step (hidden steps are skipped). */
const controlsIn = (el: Element | null) =>
  Array.from(el?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea') ?? [])

/**
 * Guided contact — the same forms as /contact, asked one question at a time, in the order and words
 * set in the Form Builder. Every path's questions live in one form each (all mounted, only the current step shown),
 * so typed answers and chosen files survive going back and forth, and the form submits as usual.
 */
export function GuidedContactPage() {
  const { items: forms } = useContent('forms')
  const { guided } = useContent('pages/contact').sections
  const [pathId, setPathId] = useState<string | null>(null)
  // 0 … steps.length - 1 are questions; steps.length is the review
  const [index, setIndex] = useState(0)
  const [returnToReview, setReturnToReview] = useState(false)
  const [answers, setAnswers] = useState<Record<string, Answers>>(() =>
    Object.fromEntries(forms.map((f) => [f.slug, startingAnswers(f.fields)])),
  )
  const [files, setFiles] = useState<Record<string, string[]>>({})
  const [status, setStatus] = useState<Status>('idle')
  const [problem, setProblem] = useState('')
  const [reference, setReference] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [opened] = useState(() => performance.now())
  const { email, phone } = useContent('site').general
  const stageRef = useRef<HTMLDivElement>(null)
  const lenis = useLenis()
  const formRefs = useRef<Record<string, HTMLFormElement | null>>({})

  const path = forms.find((f) => f.slug === pathId) ?? null
  // a condition can add or drop a question, so the count follows the answers
  const pathSteps = path ? guidedSteps(path, answers[path.slug]) : []
  const reviewIndex = pathSteps.length
  const total = pathSteps.length + 2 // opening + questions + review
  const position = pathId ? Math.min(index, reviewIndex) + 2 : 1
  const done = status === 'sent'

  // move focus to the new question, so typing can start straight away
  // each question starts at the top of the page
  useEffect(() => {
    if (window.scrollY < 1) return
    if (lenis) lenis.scrollTo(0, { duration: 0.6 })
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [pathId, index, done, lenis])

  useEffect(() => {
    if (!pathId) return // the opening choices wait for the visitor; focusing one would look picked
    const active = stageRef.current?.querySelector('[data-active="true"]')
    // the review starts from its heading, not the first Change button
    const review = index >= reviewIndex
    const target = review
      ? active?.querySelector<HTMLElement>('h1')
      : active?.querySelector<HTMLElement>('input:checked') ??
        active?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, button')
    target?.focus({ preventScroll: true })
  }, [pathId, index, done, reviewIndex])

  const choosePath = (id: string) => {
    setPathId(id)
    setIndex(0)
    setReturnToReview(false)
    setStatus('idle')
  }

  /** check the current step's answers before moving on */
  const currentValid = () => {
    if (!pathId) return false
    const active = formRefs.current[pathId]?.querySelector('[data-active="true"]')
    for (const control of controlsIn(active ?? null)) {
      if (!control.checkValidity()) {
        control.reportValidity()
        return false
      }
    }
    return true
  }

  /** The first question still waiting for an answer: a changed answer can bring up new ones. */
  const unfinished = () =>
    Array.from(formRefs.current[pathId ?? '']?.querySelectorAll('[data-step]') ?? []).findIndex((el) => controlsIn(el).some((c) => !c.checkValidity()))

  const next = () => {
    if (!currentValid()) return
    if (returnToReview) {
      const left = unfinished()
      if (left >= 0) return setIndex(left)
      setReturnToReview(false)
      setIndex(reviewIndex)
    } else setIndex((i) => Math.min(i + 1, reviewIndex))
  }

  const back = () => {
    if (returnToReview) {
      setReturnToReview(false)
      setIndex(reviewIndex)
    } else if (index === 0) setPathId(null)
    else setIndex((i) => i - 1)
  }

  const edit = (stepIndex: number) => {
    setIndex(stepIndex)
    setReturnToReview(true)
  }

  const onChange = (form: FormConfig) => (event: FormEvent<HTMLFormElement>) => {
    const now = readAnswers(form.fields, event.currentTarget)
    setAnswers((all) => ({ ...all, [form.slug]: now }))
  }

  const onSubmit = (current: FormConfig) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (index < reviewIndex) return next()
    const form = event.currentTarget
    const left = unfinished()
    if (left >= 0) return edit(left)
    if (!form.reportValidity()) return
    setStatus('sending')
    try {
      const sent = await submitContact(current, form, opened, 'guided')
      setReference(sent.reference)
      setStatus('sent')
    } catch (error) {
      const { message, fields } = error as SendError
      const [name] = Object.keys(fields)
      const label = current.fields.find((f) => f.key === name)?.label
      setProblem(label ? `${label}: ${fields[name]}` : message)
      setStatus('error')
      setAttempt((n) => n + 1)
    }
  }

  // ⌘/Ctrl + Enter moves on from a long answer (plain Enter makes a new line there)
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && event.target instanceof HTMLTextAreaElement) {
      event.preventDefault()
      next()
    }
  }

  const onFiles = (name: string, field: FormField) => (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const chosen = Array.from(input.files ?? [])
    const problem = fileProblem(field, chosen)
    input.setCustomValidity(problem)
    if (problem) input.reportValidity()
    setFiles((all) => ({ ...all, [name]: chosen.map((f) => f.name) }))
  }

  /** after a choice is clicked, move on by itself (a beat later, so the pick is seen);
      arrow keys only change the pick, and Enter moves on */
  const onChoice = (event: MouseEvent<HTMLInputElement>) => {
    if (event.detail > 0) window.setTimeout(next, 260)
  }

  const progress = done ? 1 : (position - 1) / (total - 1 || 1)
  const first = path ? firstName(path.fields, answers[path.slug]) : ''

  return (
    <main className={`page ${Style.page}`}>
      <div className={Style.stage} ref={stageRef}>
        {/* ---------- Top bar: where you are ---------- */}
        <div className={Style.bar}>
          <span className={Style.bar_label}>{path ? path.title : 'Contact TrustFort'}</span>
          <span className={Style.bar_count} aria-live="polite">
            {done ? 'Sent' : pathId ? `Step ${position} of ${total}` : 'Let’s begin'}
          </span>
          <span className={Style.track} aria-hidden="true">
            <span className={Style.fill} style={{ transform: `scaleX(${progress})` }} />
          </span>
        </div>

        {/* ---------- Opening question ---------- */}
        {!pathId && (
          <section className={Style.step} data-active="true" aria-labelledby="guided-opening">
            <h1 id="guided-opening" className={Style.question}>
              {guided?.question ?? 'What brings you to TrustFort?'}
            </h1>
            {guided?.hint && <p className={Style.hint}>{guided.hint}</p>}
            <div className={Style.paths}>
              {forms.map((p) => (
                <button key={p.slug} type="button" className={Style.path} onClick={() => choosePath(p.slug)}>
                  <span className={Style.path_title}>{p.title}</span>
                  <span className={Style.path_text}>{p.description}</span>
                  <span className={Style.path_arrow} aria-hidden="true">
                    →
                  </span>
                </button>
              ))}
            </div>
            <p className={Style.aside}>
              Prefer the full form? <Link to="/contact">See every field at once</Link>
            </p>
          </section>
        )}

        {/* ---------- One form per path ---------- */}
        {forms.map((p) => {
          const a = answers[p.slug]
          const own = guidedSteps(p, a)
          const showing = pathId === p.slug && !done
          return (
            <form
              key={p.slug}
              ref={(el) => {
                formRefs.current[p.slug] = el
              }}
              className={Style.form}
              hidden={!showing}
              noValidate
              onChange={onChange(p)}
              onSubmit={onSubmit(p)}
              onKeyDown={onKeyDown}
            >
              {own.map((step, i) => {
                const active = showing && i === index
                const { fields } = step
                const single = fields.length === 1
                const optional = fields.every((f) => !f.required)
                const choice = single && (fields[0].type === 'select' || fields[0].type === 'radio')
                const qid = `${p.slug}-q-${i}`
                return (
                  <section
                    key={fields[0].id}
                    className={Style.step}
                    hidden={!active}
                    data-active={active}
                    data-step={i}
                    aria-labelledby={qid}
                  >
                    <h1 id={qid} className={Style.question}>
                      {withName(step.question, firstName(p.fields, a))}
                    </h1>
                    {step.hint && <p className={Style.hint}>{step.hint}</p>}

                    <div className={single ? Style.answer : `${Style.answer} ${Style.answer_multi}`}>
                      {fields.map((field) => (
                        <Control
                          key={field.id}
                          field={field}
                          id={`${p.slug}-${field.key}`}
                          labelled={single ? qid : undefined}
                          files={files[`${p.slug}-${field.key}`]}
                          answered={Boolean(a[field.id]?.length)}
                          onFiles={onFiles(`${p.slug}-${field.key}`, field)}
                          onChoice={onChoice}
                        />
                      ))}
                    </div>

                    <Nav
                      onBack={back}
                      nextLabel={returnToReview ? 'Save' : optional && !fields.some((f) => a[f.id]?.length) ? 'Skip' : 'Next'}
                      enterHint={!choice && fields.every((f) => f.type !== 'file' && f.type !== 'checkbox')}
                      textarea={fields.some((f) => f.type === 'textarea')}
                    />
                  </section>
                )
              })}

              {visibleFields(p.fields, a).map((f) => f.type === 'hidden' && <HiddenField key={f.id} field={f} read={visitDetail} />)}

              {/* ---------- Review ---------- */}
              <section
                className={Style.step}
                hidden={!(showing && index === own.length)}
                data-active={showing && index === own.length}
                aria-labelledby={`${p.slug}-review`}
              >
                <h1 id={`${p.slug}-review`} className={Style.question} tabIndex={-1}>
                  {first ? `All set, ${first}.` : 'All set.'}
                </h1>
                <p className={Style.hint}>Check your answers, then send them to the TrustFort team.</p>

                <dl className={Style.review}>
                  {own.map((step, i) =>
                    step.fields.map((field) => {
                      const value = (a[field.id] ?? []).join(', ')
                      return (
                        <div key={field.id} className={Style.review_row}>
                          <dt>{field.label}</dt>
                          <dd>{value.trim() ? value : <span className={Style.empty}>—</span>}</dd>
                          <button type="button" className={Style.change} onClick={() => edit(i)}>
                            Change
                          </button>
                        </div>
                      )
                    }),
                  )}
                </dl>

                <label className={Style.consent}>
                  <input className={Style.checkbox} type="checkbox" name="consent" value="yes" required />
                  <span>{p.consent} *</span>
                </label>

                <FormGuard active={showing && index === own.length} attempt={attempt} />

                <div className={Style.nav}>
                  <button type="button" className={Style.back} onClick={back}>
                    ← Back
                  </button>
                  <button type="submit" className={Style.next} disabled={status === 'sending'}>
                    {status === 'sending' ? 'Sending…' : p.submit_label}
                  </button>
                </div>
                {status === 'error' && (
                  <p className={Style.error} role="alert">
                    {problem || `Your answers could not be sent. Please try again, or write to ${email}.`}
                  </p>
                )}
              </section>
            </form>
          )
        })}

        {/* ---------- Thank you ---------- */}
        {done && (
          <section className={Style.step} data-active="true" aria-labelledby="guided-done">
            <h1 id="guided-done" className={Style.question} tabIndex={-1}>
              {first ? `Thank you, ${first}.` : 'Thank you.'}
            </h1>
            <p className={Style.hint}>
              We have your details and will be in touch soon. Your reference is {reference}.
            </p>
            <div className={Style.nav}>
              <Link className={Style.next} to="/">
                Back to home
              </Link>
              <a className={Style.back} href={telHref(phone)}>
                Or call {phone}
              </a>
            </div>
          </section>
        )}
      </div>
    </main>
  )
}

function Nav({
  onBack,
  nextLabel,
  enterHint,
  textarea,
}: {
  onBack: () => void
  nextLabel: string
  enterHint: boolean
  textarea: boolean
}) {
  return (
    <div className={Style.nav}>
      <button type="button" className={Style.back} onClick={onBack}>
        ← Back
      </button>
      <button type="submit" className={nextLabel === 'Skip' ? `${Style.next} ${Style.skip}` : Style.next}>
        {nextLabel}
      </button>
      {enterHint && (
        <span className={Style.enter} aria-hidden="true">
          {textarea ? 'or press ⌘ + Enter' : 'or press Enter ↵'}
        </span>
      )}
    </div>
  )
}

function Control({
  field,
  id,
  labelled,
  files,
  answered,
  onFiles,
  onChoice,
}: {
  field: FormField
  id: string
  /** when the question itself names the field, it labels the control */
  labelled?: string
  files?: string[]
  answered: boolean
  onFiles: (event: ChangeEvent<HTMLInputElement>) => void
  onChoice: (event: MouseEvent<HTMLInputElement>) => void
}) {
  const label = (
    <label className={labelled ? Style.sr_only : Style.label} htmlFor={id}>
      {field.label}
      {field.required ? ' *' : ''}
    </label>
  )

  const several = field.type === 'checkbox'
  if (field.type === 'select' || field.type === 'radio' || several) {
    return (
      <fieldset className={Style.choices} aria-labelledby={labelled}>
        {!labelled && <legend className={Style.label}>{field.label}{field.required ? ' *' : ''}</legend>}
        {field.options.map((option, i) => (
          <label key={option} className={Style.choice}>
            <input
              type={several ? 'checkbox' : 'radio'}
              name={field.key}
              value={option}
              required={field.required && (!several || (i === 0 && !answered))}
              defaultChecked={option === field.default}
              onClick={several ? undefined : onChoice}
            />
            <span>{option}</span>
          </label>
        ))}
        {field.help && <span className={Style.file_hint}>{field.help}</span>}
      </fieldset>
    )
  }

  if (field.type === 'file') {
    return (
      <div className={Style.file_wrap}>
        {label}
        <div className={files?.length ? `${Style.drop} ${Style.drop_filled}` : Style.drop}>
          <input
            id={id}
            className={Style.file_input}
            type="file"
            name={field.key}
            accept={field.validation.accept?.join(',')}
            multiple={(field.validation.max_files ?? 1) > 1}
            required={field.required}
            aria-labelledby={labelled}
            onChange={onFiles}
          />
          <span className={Style.drop_button} aria-hidden="true">
            {(field.validation.max_files ?? 1) > 1 ? 'Choose files' : 'Choose file'}
          </span>
          <span className={Style.drop_names} aria-hidden="true">
            {files?.length ? files.join(', ') : 'or drop here'}
          </span>
        </div>
        {field.help && <span className={Style.file_hint}>{field.help}</span>}
      </div>
    )
  }

  const { type, ...limits } = inputProps(field)
  const shared = { id, name: field.key, required: field.required, placeholder: field.placeholder, defaultValue: field.default }
  return (
    <div>
      {label}
      <div className={Style.field}>
        {field.type === 'textarea' ? (
          <textarea {...shared} className={Style.textarea} minLength={limits.minLength} maxLength={limits.maxLength} rows={4} />
        ) : (
          <input {...shared} {...limits} className={Style.input} type={type} />
        )}
      </div>
      {field.help && <span className={Style.file_hint}>{field.help}</span>}
    </div>
  )
}
