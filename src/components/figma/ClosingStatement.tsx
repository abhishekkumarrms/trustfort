import Style from './ClosingStatement.module.css'

/** "From visual proof to useful detail." block that closes the Work and Services pages. */
export function ClosingStatement() {
  return (
    <section className={Style.closing} aria-labelledby="closing-statement-title" data-section="closing">
      <h2 id="closing-statement-title" className={Style.title} data-reveal="title">
        From visual proof
        <br />
        to useful detail.
      </h2>
      <p className={Style.text} data-reveal="rise">
        TrustFort is an experiential marketing and event management company delivering memorable brand
        experiences across events, MICE, BTL activations, institutional engagements, branding and production.
      </p>
    </section>
  )
}
