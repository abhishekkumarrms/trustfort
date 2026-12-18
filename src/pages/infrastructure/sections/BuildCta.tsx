import { CONTACT } from '@/pages/contact/contact.data'
import Style from './Minimal.module.css'

export function BuildCta() {
  return (
    <section className={`${Style.section} ${Style.cta}`} data-section="cta" aria-labelledby="cta-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="cta-title" className={Style.cta_title} data-reveal="title">
            Let&rsquo;s build it.
          </h2>
          <div className={Style.actions} data-reveal="rise">
            <a className={Style.button} href={CONTACT.whatsappHref} target="_blank" rel="noreferrer">
              Message us on WhatsApp
            </a>
            <a className={Style.cta_link} href={`mailto:${CONTACT.email}`}>
              {CONTACT.email}
            </a>
            <a className={Style.cta_link} href={CONTACT.phoneHref}>
              {CONTACT.phone}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
