import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'
import { useLenis } from '@/providers/SmoothScrollContext'
import { CONTACT, MAX_FILE_MB, contactPaths, type ContactPath, type Field, type PathId } from '../contact.data'
import { submitContactData } from '../submitContact'
import { opening, questionText, steps, type Answers } from './guided.data'
import Style from './GuidedContactPage.module.css'

type Status = 'idle' | 'sending' | 'sent' | 'email' | 'error'

const fieldsOf = (path: ContactPath) => new Map(path.form.fields.map((f) => [f.name, f]))

/** The visible controls inside one step (hidden steps are skipped). */
const controlsIn = (el: Element | null) =>
  Array.from(el?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea') ?? [])

/**
 * Guided contact — the same three paths as /contact, asked one question at a time.
 * Every path's questions live in one form each (all mounted, only the current step shown),
 * so typed answers and chosen files survive going back and forth, and the form submits as usual.
 */
export function GuidedContactPage() {
  const [pathId, setPathId] = useState<PathId | null>(null)
  // 0 … steps.length - 1 are questions; steps.length is the review
  const [index, setIndex] = useState(0)
  const [returnToReview, setReturnToReview] = useState(false)
  const [answers, setAnswers] = useState<Record<PathId, Answers>>({ project: {}, vendor: {}, career: {} })
  const [files, setFiles] = useState<Record<string, string[]>>({})
  const [status, setStatus] = useState<Status>('idle')
  const stageRef = useRef<HTMLDivElement>(null)
  const lenis = useLenis()
  const formRefs = useRef<Partial<Record<PathId, HTMLFormElement | null>>>({})

  const path = contactPaths.find((p) => p.id === pathId) ?? null
  const pathSteps = pathId ? steps[pathId] : []
  const reviewIndex = pathSteps.length
  const total = pathSteps.length + 2 // opening + questions + review
  const position = pathId ? Math.min(index, reviewIndex) + 2 : 1
  const done = status === 'sent' || status === 'email'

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
        active?.querySelector<HTMLElement>('input:not([type="checkbox"]), textarea, button')
    target?.focus({ preventScroll: true })
  }, [pathId, index, done, reviewIndex])

  const readAnswers = (form: HTMLFormElement): Answers => {
    const strings: Answers = {}
    new FormData(form).forEach((value, key) => {
      if (typeof value === 'string') strings[key] = value
    })
    return strings
  }

  const choosePath = (id: PathId) => {
    const form = formRefs.current[id]
    if (form) setAnswers((all) => ({ ...all, [id]: readAnswers(form) }))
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

  const next = () => {
    if (!currentValid()) return
    if (returnToReview) {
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

  const onChange = (id: PathId) => (event: FormEvent<HTMLFormElement>) => {
    const strings = readAnswers(event.currentTarget)
    setAnswers((all) => ({ ...all, [id]: strings }))
  }

  const onSubmit = (current: ContactPath) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (index < reviewIndex) return next()
    const form = event.currentTarget
    if (!form.reportValidity()) return
    setStatus('sending')
    try {
      setStatus(await submitContactData(current, new FormData(form)))
    } catch {
      setStatus('error')
    }
  }

  // ⌘/Ctrl + Enter moves on from a long answer (plain Enter makes a new line there)
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && event.target instanceof HTMLTextAreaElement) {
      event.preventDefault()
      next()
    }
  }

  const onFiles = (name: string) => (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const chosen = Array.from(input.files ?? [])
    const tooBig = chosen.find((f) => f.size > MAX_FILE_MB * 1024 * 1024)
    input.setCustomValidity(tooBig ? `“${tooBig.name}” is larger than ${MAX_FILE_MB} MB.` : '')
    if (tooBig) input.reportValidity()
    setFiles((all) => ({ ...all, [name]: chosen.map((f) => f.name) }))
  }

  /** after a choice is clicked, move on by itself (a beat later, so the pick is seen);
      arrow keys only change the pick, and Enter moves on */
  const onChoice = (event: MouseEvent<HTMLInputElement>) => {
    if (event.detail > 0) window.setTimeout(next, 260)
  }

  const progress = done ? 1 : (position - 1) / (total - 1 || 1)
  const first = (answers[pathId ?? 'project'].name || answers[pathId ?? 'project'].contact || '').trim().split(/\s+/)[0]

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
              {opening.question}
            </h1>
            <p className={Style.hint}>{opening.hint}</p>
            <div className={Style.paths}>
              {contactPaths.map((p) => (
                <button key={p.id} type="button" className={Style.path} onClick={() => choosePath(p.id)}>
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
        {contactPaths.map((p) => {
          const own = steps[p.id]
          const byName = fieldsOf(p)
          const a = answers[p.id]
          const showing = pathId === p.id && !done
          return (
            <form
              key={p.id}
              ref={(el) => {
                formRefs.current[p.id] = el
              }}
              className={Style.form}
              hidden={!showing}
              noValidate
              onChange={onChange(p.id)}
              onSubmit={onSubmit(p)}
              onKeyDown={onKeyDown}
            >
              {own.map((step, i) => {
                const active = showing && i === index
                const fields = step.fields.map((n) => byName.get(n)).filter((f): f is Field => Boolean(f))
                const single = fields.length === 1
                const optional = fields.every((f) => !f.required)
                const choice = single && fields[0].type === 'select'
                const qid = `${p.id}-q-${i}`
                return (
                  <section
                    key={step.fields.join('-')}
                    className={Style.step}
                    hidden={!active}
                    data-active={active}
                    aria-labelledby={qid}
                  >
                    <h1 id={qid} className={Style.question}>
                      {questionText(step, a)}
                    </h1>
                    {step.hint && <p className={Style.hint}>{step.hint}</p>}

                    <div className={single ? Style.answer : `${Style.answer} ${Style.answer_multi}`}>
                      {fields.map((field) => (
                        <Control
                          key={field.name}
                          field={field}
                          id={`${p.id}-${field.name}`}
                          labelled={single ? qid : undefined}
                          files={files[`${p.id}-${field.name}`]}
                          onFiles={onFiles(`${p.id}-${field.name}`)}
                          onChoice={onChoice}
                        />
                      ))}
                    </div>

                    <Nav
                      onBack={back}
                      nextLabel={returnToReview ? 'Save' : optional && !fields.some((f) => a[f.name]) ? 'Skip' : 'Next'}
                      enterHint={!choice && fields.every((f) => f.type !== 'file')}
                      textarea={fields.some((f) => f.type === 'textarea')}
                    />
                  </section>
                )
              })}

              {/* ---------- Review ---------- */}
              <section
                className={Style.step}
                hidden={!(showing && index === own.length)}
                data-active={showing && index === own.length}
                aria-labelledby={`${p.id}-review`}
              >
                <h1 id={`${p.id}-review`} className={Style.question} tabIndex={-1}>
                  {first ? `All set, ${first}.` : 'All set.'}
                </h1>
                <p className={Style.hint}>Check your answers — change anything you like — then send them to the TrustFort team.</p>

                <dl className={Style.review}>
                  {own.map((step, i) =>
                    step.fields.map((name) => {
                      const field = byName.get(name)
                      if (!field) return null
                      const value = field.type === 'file' ? (files[`${p.id}-${name}`] ?? []).join(', ') : a[name]
                      return (
                        <div key={name} className={Style.review_row}>
                          <dt>{field.label}</dt>
                          <dd>{value?.trim() ? value : <span className={Style.empty}>—</span>}</dd>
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
                  <span>{p.form.consent} *</span>
                </label>

                <div className={Style.nav}>
                  <button type="button" className={Style.back} onClick={back}>
                    ← Back
                  </button>
                  <button type="submit" className={Style.next} disabled={status === 'sending'}>
                    {status === 'sending' ? 'Sending…' : p.form.submit}
                  </button>
                </div>
                {status === 'error' && (
                  <p className={Style.error} role="alert">
                    Something went wrong while sending. Please try again, or write to {CONTACT.email}.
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
              {status === 'sent'
                ? 'Your details have reached the right TrustFort team. We will be in touch soon.'
                : 'Your email app should open with everything written out. Please attach any files you chose, then send it.'}
            </p>
            <div className={Style.nav}>
              <Link className={Style.next} to="/">
                Back to home
              </Link>
              <a className={Style.back} href={CONTACT.phoneHref}>
                Or call {CONTACT.phone}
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
  onFiles,
  onChoice,
}: {
  field: Field
  id: string
  /** when the question itself names the field, it labels the control */
  labelled?: string
  files?: string[]
  onFiles: (event: ChangeEvent<HTMLInputElement>) => void
  onChoice: (event: MouseEvent<HTMLInputElement>) => void
}) {
  const label = (
    <label className={labelled ? Style.sr_only : Style.label} htmlFor={id}>
      {field.label}
      {field.required ? ' *' : ''}
    </label>
  )

  if (field.type === 'select') {
    const options = field.options ?? []
    return (
      <fieldset className={Style.choices} aria-labelledby={labelled}>
        {!labelled && <legend className={Style.label}>{field.label}</legend>}
        {options.map((option, i) => (
          <label key={option} className={Style.choice}>
            <input
              type="radio"
              name={field.name}
              value={option}
              required={field.required}
              defaultChecked={!field.prompt && i === 0}
              onClick={onChoice}
            />
            <span>{option}</span>
          </label>
        ))}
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
            name={field.name}
            accept={field.accept}
            multiple={field.multiple}
            required={field.required}
            aria-labelledby={labelled}
            onChange={onFiles}
          />
          <span className={Style.drop_button} aria-hidden="true">
            {field.multiple ? 'Choose files' : 'Choose file'}
          </span>
          <span className={Style.drop_names} aria-hidden="true">
            {files?.length ? files.join(', ') : 'or drop here'}
          </span>
        </div>
        {field.hint && <span className={Style.file_hint}>{field.hint}</span>}
      </div>
    )
  }

  return (
    <div className={Style.field}>
      {label}
      {field.type === 'textarea' ? (
        <textarea
          id={id}
          className={Style.textarea}
          name={field.name}
          required={field.required}
          placeholder={field.placeholder}
          rows={4}
        />
      ) : (
        <input
          id={id}
          className={Style.input}
          type={field.type}
          name={field.name}
          required={field.required}
          placeholder={field.placeholder}
          autoComplete={field.autoComplete}
          min={field.type === 'number' ? 0 : undefined}
          inputMode={field.type === 'number' ? 'numeric' : undefined}
        />
      )}
    </div>
  )
}
