import { useRef } from 'react'
import { Link } from 'react-router'
import { gsap, useGSAP, scrubOnce } from '@/lib/gsap'
import { appConfig } from '@/config/app.config'
import { Icon, LogoMark } from '@/components/icon'
import Style from './Footer.module.css'

const contacts = [
  { label: 'Call', value: '+91 96169 15555', href: 'tel:+919616915555' },
  { label: 'WhatsApp', value: 'Message us', href: 'https://wa.me/919616915555' },
  { label: 'Email', value: 'enquiry@trustfort.in', href: 'mailto:enquiry@trustfort.in' },
]

const services = [
  'Event Production & MICE',
  'Exhibitions & Pavilions',
  'BTL & Brand Activations',
  'Packaging Solutions',
  'Merchandise & Promotional Products',
]

export function Footer() {
  const footerRef = useRef<HTMLElement>(null)
  const year = new Date().getFullYear()

  useGSAP(
    () => {
      const footer = footerRef.current
      if (!footer) return

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Curtain: the content sits a little lower and rises into place as the footer comes up,
        // so it feels revealed from underneath the page rather than scrolled in.
        gsap.fromTo(
          '[data-ft="inner"]',
          { yPercent: -9 },
          {
            yPercent: 0,
            ease: 'none',
            scrollTrigger: scrubOnce({ trigger: footer, start: 'top bottom', end: 'bottom bottom', scrub: true }),
          },
        )

        gsap.from(footer.querySelectorAll('[data-ft="word"]'), {
          yPercent: 115,
          duration: 1.1,
          ease: 'loader',
          stagger: 0.07,
          scrollTrigger: { trigger: footer, start: 'top 70%', once: true },
        })

        gsap.from(footer.querySelectorAll('[data-ft="contact"]'), {
          y: 30,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.08,
          scrollTrigger: { trigger: footer, start: 'top 60%', once: true },
        })

        // The big wordmark lifts out of the bottom edge.
        gsap.fromTo(
          '[data-ft="wordmark"]',
          { yPercent: 55 },
          {
            yPercent: 0,
            ease: 'none',
            scrollTrigger: scrubOnce({
              trigger: '[data-ft="wordmark-wrap"]',
              start: 'top bottom',
              end: 'bottom bottom',
              scrub: 1,
            }),
          },
        )
      })
    },
    { scope: footerRef },
  )

  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

  return (
    <footer ref={footerRef} className={Style.footer}>
      <div data-ft="inner" className={Style.inner}>
        {/* ---------- Statement + contact ---------- */}
        <div className={Style.top}>
          <div className={Style.statement}>
            <p className={Style.eyebrow}>
              <LogoMark className={Style.eyebrow_mark} color="#e01e37" />
              Have a project in mind?
            </p>
            <h2 className={Style.headline}>
              {['Ideas', 'Built.'].map((w) => (
                <span key={w} className={Style.mask}>
                  <span data-ft="word" className={Style.word}>
                    {w}
                  </span>
                </span>
              ))}
              <br />
              {['Impact', 'Delivered.'].map((w) => (
                <span key={w} className={Style.mask}>
                  <span data-ft="word" className={`${Style.word} ${w === 'Delivered.' ? Style.accent : ''}`}>
                    {w}
                  </span>
                </span>
              ))}
            </h2>
          </div>

          <ul className={Style.contacts}>
            {contacts.map((c) => (
              <li key={c.label} data-ft="contact">
                <a
                  className={Style.contact}
                  href={c.href}
                  {...(c.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                >
                  <span className={Style.contact_label}>{c.label}</span>
                  <span className={Style.contact_value}>{c.value}</span>
                  <span className={Style.contact_arrow} aria-hidden="true">
                    ↗
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* ---------- Link columns ---------- */}
        <div className={Style.columns}>
          <div className={Style.about}>
            <p className={Style.about_text}>
              One accountable team from brief to handover. Events, exhibitions and physical brand solutions,
              planned and produced in-house since 2016.
            </p>
            <p className={Style.meta}>Pan-India · Est. 2016</p>
          </div>

          <nav className={`${Style.column} ${Style.col_pages}`} aria-label="Footer">
            <p className={Style.column_title}>Pages</p>
            <ul>
              <li>
                <Link className={Style.link} to="/">
                  Home
                </Link>
              </li>
              {appConfig.navigation.map((item) => (
                <li key={item.to}>
                  <Link className={Style.link} to={item.to}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className={`${Style.column} ${Style.col_services}`}>
            <p className={Style.column_title}>Services</p>
            <ul>
              {services.map((s) => (
                <li key={s}>
                  <Link className={Style.link} to="/services">
                    {s}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className={`${Style.column} ${Style.col_follow}`}>
            <p className={Style.column_title}>Follow</p>
            <ul>
              {appConfig.navbar.menu.socials.map((s) => (
                <li key={s.label}>
                  <a className={Style.link} href={s.href} target="_blank" rel="noreferrer">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ---------- Wordmark + legal ---------- */}
        <div data-ft="wordmark-wrap" className={Style.wordmark_wrap} aria-hidden="true">
          <div data-ft="wordmark" className={Style.wordmark}>
            <Icon color="#ffffff" />
          </div>
        </div>

        <div className={Style.bottom}>
          <p>© {year} TrustFort. All rights reserved.</p>
          <button type="button" className={Style.top_button} onClick={toTop}>
            Back to top <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
    </footer>
  )
}
