import { markLarge } from '@/assets/figma'
import Style from './About.module.css'

export function AboutPartner() {
  return (
    <section className={Style.partner} aria-labelledby="about-partner-title" data-section="partner">
      <div className={Style.partner_block} data-reveal="image">
        <img className={Style.partner_mark} src={markLarge} alt="" aria-hidden="true" />
      </div>
      <div className={Style.partner_copy}>
        <h2 id="about-partner-title" className={Style.partner_title} data-reveal="title">
          One partner. Every moving part.
        </h2>
        <p className={Style.partner_tagline} data-reveal="rise">
          From the first brief
          <br />
          to the final handover.
        </p>
        <p className={Style.partner_text} data-reveal="rise">
          Ideas become memorable experiences only when design, production, technology and operations move together.
          TrustFort combines all four, giving clients clear ownership and fewer hand-offs.
        </p>
      </div>
    </section>
  )
}
