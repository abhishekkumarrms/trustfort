import { useRef, type CSSProperties } from 'react'
import { useContent } from '@/cms/store'
import { CmsLink, Lines } from '@/cms/ui'
import { useReveal } from '@/animations/useReveal'
import { usePageTransitionState } from '@/lib/pageTransitionState'
import { StartConversation } from '@/pages/home/components/StartConversation'
import { footerLogo } from '@/assets/figma'
import Style from './SiteFooter.module.css'

/** Site footer: the same on every page as on the home page (see the comment in the markup). */
export function SiteFooter() {
  const { general, branding, footer, social, navigation, policies } = useContent('site')
  const pages = navigation.footer ?? []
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
          <StartConversation />
        </div>
      )}
      <footer ref={ref} className={`${Style.footer} ${Style.no_cta}`} style={hidden}>
      {/* the columns are placed by hand; a longer menu makes the row taller */}
      <div className={Style.bottom} style={{ '--rows': Math.max(pages.length, social.links.length) } as CSSProperties}>
        <div className={Style.about} data-reveal="rise">
          <img className={Style.logo} src={branding.footer_logo?.url ?? footerLogo} alt={general.site_name} />
          {footer.text && <p className={Style.about_text}>{footer.text}</p>}
        </div>

        <nav className={`${Style.list} ${Style.pages}`} aria-label="Footer" data-reveal="rise">
          {pages.map((p) => (
            <CmsLink key={p.label} className={Style.link} to={p.url}>
              {p.label}
            </CmsLink>
          ))}
        </nav>

        <div className={`${Style.list} ${Style.socials}`} data-reveal="rise">
          {social.links.map((s) => (
            <CmsLink key={s.label} className={Style.link} to={s.url}>
              {s.label}
            </CmsLink>
          ))}
        </div>

        <address className={Style.address} data-reveal="rise">
          {general.addresses
            .filter((a) => a.in_footer)
            .map((a) => (
              <span key={a.label}>
                <Lines text={a.lines} />
              </span>
            ))}
        </address>
      </div>
      {(footer.copyright || policies.length > 0) && (
        <div className={Style.legal}>
          <span>{footer.copyright}</span>
          {policies.map((p) => (
            <CmsLink key={p.url} to={p.url}>
              {p.label}
            </CmsLink>
          ))}
        </div>
      )}
    </footer>
    </>
  )
}
