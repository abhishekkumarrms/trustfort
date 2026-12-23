import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import { useContent } from '@/cms/store'
import { Lines } from '@/cms/ui'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { ContactForm } from './components/ContactForm'
import { telHref, whatsappHref } from '@/lib/contactLinks'
import Style from './ContactPage.module.css'

/** The tint the form panel runs on in, down through the closing statement, the CTA and the footer. */
const PANEL_TINT = '#f8f8f8'

/**
 * Contact — after the client's "Desktop - 65" frame: a big two-line title, then a light panel that
 * opens with a switch between the published forms (Admin → Form Builder) and holds the form —
 * heading and note on the left, underlined fields on the right.
 * Deep links: /contact?path=vendor or /contact?path=career open that form.
 */
export function ContactPage() {
  const { intro } = useContent('pages/contact').sections
  const { items: forms } = useContent('forms')
  const { general } = useContent('site')
  const [office] = general.addresses
  const [params, setParams] = useSearchParams()
  const requested = params.get('path')
  // the URL is the single source of truth for which form is open
  const active = (forms.find((f) => f.slug === requested) ?? forms[0])?.slug
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  // the panel's tint carries on to the bottom of the site (closing statement, CTA, footer)
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--footer-bg', PANEL_TINT)
    return () => {
      root.style.removeProperty('--footer-bg')
    }
  }, [])

  const select = (id: string, focus = false) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (id === forms[0].slug) next.delete('path')
        else next.set('path', id)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
    if (focus) tabRefs.current[id]?.focus()
  }

  // arrow keys move between the forms (standard tab behaviour)
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const ids = forms.map((f) => f.slug)
    const index = ids.indexOf(active ?? '')
    const next =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? ids[(index + 1) % ids.length]
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? ids[(index - 1 + ids.length) % ids.length]
          : event.key === 'Home'
            ? ids[0]
            : event.key === 'End'
              ? ids[ids.length - 1]
              : null
    if (!next) return
    event.preventDefault()
    select(next, true)
  }

  return (
    <main className={`page ${Style.page}`}>
      {/* ---------- Intro ---------- */}
      <header className={Style.hero}>
        <h1 className={Style.title}>
          <Lines text={intro?.heading ?? ''} />
        </h1>
        <p className={Style.lead}>
          {intro?.text}
        </p>
      </header>

      {/* ---------- The open form ---------- */}
      <section className={Style.panel}>
        {/* ---------- The open forms: a squared switch with a sliding black marker ---------- */}
        {forms.length > 1 && (
        <div
          className={forms.length > 3 ? `${Style.tabs} ${Style.tabs_many}` : Style.tabs}
          role="tablist"
          aria-label="Contact options"
          onKeyDown={onTabKey}
          style={{ '--i': forms.findIndex((f) => f.slug === active), '--n': forms.length } as CSSProperties}
        >
          <span className={Style.marker} aria-hidden="true" />
          {forms.map((form) => {
            const selected = active === form.slug
            return (
              <button
                key={form.slug}
                ref={(el) => {
                  tabRefs.current[form.slug] = el
                }}
                type="button"
                role="tab"
                id={`contact-tab-${form.slug}`}
                aria-selected={selected}
                aria-controls={`contact-panel-${form.slug}`}
                tabIndex={selected ? 0 : -1}
                className={selected ? `${Style.tab} ${Style.tab_active}` : Style.tab}
                onClick={() => select(form.slug)}
              >
                <span className={Style.tab_title}>{form.title}</span>
              </button>
            )
          })}
        </div>
        )}
        {!forms.length && (
          <p className={Style.intro}>
            Our forms are closed for now. Write to <a href={`mailto:${general.email}`}>{general.email}</a> and we will reply.
          </p>
        )}

        {/* all of them stay mounted so anything typed survives switching paths */}
        {forms.map((form) => (
          <div
            key={form.slug}
            role="tabpanel"
            id={`contact-panel-${form.slug}`}
            aria-labelledby={`contact-tab-${form.slug}`}
            hidden={active !== form.slug}
            className={Style.panel_grid}
          >
            <div className={Style.aside}>
              <h2 className={Style.heading}>{form.heading}</h2>
              <p className={Style.intro}>{form.intro}</p>

              <dl className={Style.details} aria-label="Contact details">
                <div className={Style.detail}>
                  <dt>Call</dt>
                  <dd>
                    <a href={telHref(general.phone)}>{general.phone}</a>
                  </dd>
                </div>
                {general.whatsapp && (
                  <div className={Style.detail}>
                    <dt>WhatsApp</dt>
                    <dd>
                      <a href={whatsappHref(general.whatsapp)} target="_blank" rel="noreferrer">
                        {general.whatsapp}
                      </a>
                    </dd>
                  </div>
                )}
                <div className={Style.detail}>
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${general.email}`}>{general.email}</a>
                  </dd>
                </div>
                {office && (
                  <div className={Style.detail}>
                    <dt>Office</dt>
                    <dd>
                      <address>
                        <Lines text={office.lines} />
                      </address>
                    </dd>
                  </div>
                )}
                {general.hours && (
                  <div className={Style.detail}>
                    <dt>Hours</dt>
                    <dd>{general.hours}</dd>
                  </div>
                )}
              </dl>
            </div>

            <ContactForm form={form} active={active === form.slug} />
          </div>
        ))}

        <div className={Style.closing}>
          <ClosingStatement />
        </div>
      </section>
    </main>
  )
}
