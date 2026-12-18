import { capabilities } from '../infrastructure.data'
import Style from './Minimal.module.css'

export function CapabilityGrid() {
  return (
    <section className={Style.section} data-section="capabilities" aria-labelledby="cap-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="cap-title" className={Style.title} data-reveal="title">
            Six capabilities. <span className={Style.muted}>One accountable team.</span>
          </h2>
          <p className={Style.body} data-reveal="rise">
            Design, production, technology and operations owned in-house, so the people who plan it are the people who
            build it.
          </p>
          <ul className={Style.grid}>
            {capabilities.map((item) => (
              <li key={item.title} className={Style.cell} data-reveal="rise">
                <h3 className={Style.cell_title}>{item.title}</h3>
                <p className={Style.cell_text}>{item.text}</p>
                {item.tag && <p className={Style.cell_note}>{item.tag}</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
