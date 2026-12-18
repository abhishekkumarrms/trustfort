import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { ContactForm } from './components/ContactForm'
import { CONTACT, contactPaths, isPathId, type PathId } from './contact.data'
import Style from './ContactPage.module.css'

/** The tint the form panel runs on in, down through the closing statement, the CTA and the footer. */
const PANEL_TINT = '#f8f8f8'

/**
 * Contact — after the client's "Desktop - 65" frame: a big two-line title, then a light panel that
 * opens with a switch between the three paths (project, vendor, careers) and holds the form —
 * heading and note on the left, underlined fields on the right.
 * Deep links: /contact?path=vendor or /contact?path=career open that form.
 */
export function ContactPage() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('path')
  // the URL is the single source of truth for which form is open
  const active: PathId = isPathId(requested) ? requested : 'project'
  const tabRefs = useRef<Partial<Record<PathId, HTMLButtonElement | null>>>({})

  // the panel's tint carries on to the bottom of the site (closing statement, CTA, footer)
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--footer-bg', PANEL_TINT)
    return () => {
      root.style.removeProperty('--footer-bg')
    }
  }, [])

  const select = (id: PathId, focus = false) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (id === 'project') next.delete('path')
        else next.set('path', id)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
    if (focus) tabRefs.current[id]?.focus()
  }

  // arrow keys move between the three paths (standard tab behaviour)
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const ids = contactPaths.map((p) => p.id)
    const index = ids.indexOf(active)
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
          Three ways to
          <br />
          connect with us.
        </h1>
        <p className={Style.lead}>
          Start a project, register your company as a vendor partner, or explore career, internship and freelance
          opportunities with TrustFort.
        </p>
      </header>

      {/* ---------- The open form ---------- */}
      <section className={Style.panel}>
        {/* ---------- The three paths: a squared switch with a sliding black marker ---------- */}
        <div
          className={Style.tabs}
          role="tablist"
          aria-label="Contact options"
          onKeyDown={onTabKey}
          style={{ '--i': contactPaths.findIndex((p) => p.id === active) } as CSSProperties}
        >
          <span className={Style.marker} aria-hidden="true" />
          {contactPaths.map((path) => {
            const selected = active === path.id
            return (
              <button
                key={path.id}
                ref={(el) => {
                  tabRefs.current[path.id] = el
                }}
                type="button"
                role="tab"
                id={`contact-tab-${path.id}`}
                aria-selected={selected}
                aria-controls={`contact-panel-${path.id}`}
                tabIndex={selected ? 0 : -1}
                className={selected ? `${Style.tab} ${Style.tab_active}` : Style.tab}
                onClick={() => select(path.id)}
              >
                <span className={Style.tab_title}>{path.title}</span>
              </button>
            )
          })}
        </div>

        {/* all three stay mounted so anything typed survives switching paths */}
        {contactPaths.map((path) => (
          <div
            key={path.id}
            role="tabpanel"
            id={`contact-panel-${path.id}`}
            aria-labelledby={`contact-tab-${path.id}`}
            hidden={active !== path.id}
            className={Style.panel_grid}
          >
            <div className={Style.aside}>
              <h2 className={Style.heading}>{path.form.heading}</h2>
              <p className={Style.intro}>{path.form.intro}</p>

              <dl className={Style.details} aria-label="Contact details">
                <div className={Style.detail}>
                  <dt>Call &amp; WhatsApp</dt>
                  <dd>
                    <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>
                  </dd>
                </div>
                <div className={Style.detail}>
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
                  </dd>
                </div>
                <div className={Style.detail}>
                  <dt>Office</dt>
                  <dd>
                    <address>
                      {CONTACT.office.map((line) => (
                        <span key={line}>{line}</span>
                      ))}
                    </address>
                  </dd>
                </div>
                <div className={Style.detail}>
                  <dt>Hours</dt>
                  <dd>{CONTACT.hours}</dd>
                </div>
              </dl>
            </div>

            <ContactForm path={path} />
          </div>
        ))}

        <div className={Style.closing}>
          <ClosingStatement />
        </div>
      </section>
    </main>
  )
}
