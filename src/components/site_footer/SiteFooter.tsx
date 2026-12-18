import { useRef } from 'react'
import { Link } from 'react-router'
import { useReveal } from '@/animations/useReveal'
import { usePageTransitionState } from '@/lib/pageTransitionState'
import { StartConversation } from '@/pages/home/components/StartConversation'
import { footerLogo } from '@/assets/figma'
import Style from './SiteFooter.module.css'

const pages = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Work', to: '/works' },
  { label: 'Infrastructure', to: '/infrastructure' },
  { label: 'Clients', to: '/clients' },
  { label: 'Contact', to: '/contact' },
]

const socials = [
  { label: 'Instagram', href: 'https://www.instagram.com/' },
  { label: 'Facebook', href: 'https://www.facebook.com/' },
  { label: 'X', href: 'https://x.com/' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
]

/** Site footer: the same on every page as on the home page (see the comment in the markup). */
export function SiteFooter() {
  const ref = useRef<HTMLElement>(null)
  // Pages that already end with their own CTA (Home) hide this one via the route handle.
  // Read from the transition state so it follows the page on screen, not the URL.
  const { phase, hideFooterCta: hideCta } = usePageTransitionState()
  useReveal(ref, [hideCta])

  const hidden = phase === 'entering' ? { visibility: 'hidden' as const } : undefined

  return (
    <>
      {/* Every page ends like the home page: its "Let's Start a Conversation" row, then the footer.
          Pages that already end with their own (Home) hide it via the route handle. */}
      {!hideCta && (
        <div style={hidden}>
          <StartConversation ctaOnly />
        </div>
      )}
      <footer ref={ref} className={`${Style.footer} ${Style.no_cta}`} style={hidden}>
      <div className={Style.bottom}>
        <div className={Style.about} data-reveal="rise">
          <img className={Style.logo} src={footerLogo} alt="TrustFort" />
          <p className={Style.about_text}>
            We create meaningful experiences through events, brand activations, exhibitions, MICE, and creative
            execution that help brands connect, engage, and make a lasting impact.
          </p>
        </div>

        <nav className={`${Style.list} ${Style.pages}`} aria-label="Footer" data-reveal="rise">
          {pages.map((p) => (
            <Link key={p.label} className={Style.link} to={p.to}>
              {p.label}
            </Link>
          ))}
        </nav>

        <div className={`${Style.list} ${Style.socials}`} data-reveal="rise">
          {socials.map((s) => (
            <a key={s.label} className={Style.link} href={s.href} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </div>

        <address className={Style.address} data-reveal="rise">
          <span>
            Spring House, MG Road
            <br />
            DLF Phase - 1, Sector 28
            <br />
            Gurugram - 122001
          </span>
          <span>
            Office No. 7,
            <br />
            Shree Ji Enclave, 1/1G,
            <br />
            Nawabganj, Kanpur,
            <br />
            Uttar Pradesh – 208002
          </span>
        </address>
      </div>
    </footer>
    </>
  )
}
