import { useContent } from '@/cms/store'
import type { InfrastructureSections } from '@/cms/types'
import { telHref, whatsappHref } from '@/lib/contactLinks'
import Style from './Minimal.module.css'

export function BuildCta({ content }: { content: InfrastructureSections['cta'] }) {
  const { email, phone, whatsapp } = useContent('site').general
  return (
    <section className={`${Style.section} ${Style.cta}`} data-section="cta" aria-labelledby="cta-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="cta-title" className={Style.cta_title} data-reveal="title">
            {content.title}
          </h2>
          <div className={Style.actions} data-reveal="rise">
            {whatsapp && content.whatsapp_label && (
              <a className={Style.button} href={whatsappHref(whatsapp)} target="_blank" rel="noreferrer">
                {content.whatsapp_label}
              </a>
            )}
            <a className={Style.cta_link} href={`mailto:${email}`}>
              {email}
            </a>
            <a className={Style.cta_link} href={telHref(phone)}>
              {phone}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
