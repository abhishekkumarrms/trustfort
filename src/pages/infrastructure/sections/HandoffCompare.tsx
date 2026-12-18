import { handoffLabels } from '../infrastructure.data'
import Style from './Minimal.module.css'

export function HandoffCompare() {
  return (
    <section className={Style.section} data-section="handoffs" aria-labelledby="handoff-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="handoff-title" className={Style.title} data-reveal="title">
            Fewer hand-offs. <span className={Style.muted}>Fewer gaps.</span>
          </h2>
          <p className={Style.body} data-reveal="rise">
            When design, print, fabrication, technical production, operations and logistics sit with separate vendors,
            every hand-off is a place for detail to slip. At TrustFort they sit with one team, so decisions are faster
            and quality stays under control.
          </p>
          <ul className={Style.flow} data-reveal="rise" aria-label="Everything under one roof">
            {handoffLabels.map((label) => (
              <li key={label}>{label}</li>
            ))}
            <li className={Style.flow_end}>One team</li>
          </ul>
        </div>
      </div>
    </section>
  )
}
