import { stations } from '../infrastructure.data'
import Style from './Minimal.module.css'

/** "From file to floor": the eight in-house stations, pre-press to installation. */
export function ProductionLine() {
  return (
    <section className={Style.section} data-section="line" aria-labelledby="line-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="line-title" className={Style.title} data-reveal="title">
            From file to floor. <span className={Style.muted}>Eight stations, no outside hand-offs.</span>
          </h2>
          <ul className={`${Style.grid} ${Style.grid_four}`}>
            {stations.map((s) => (
              <li key={s.id} className={Style.cell} data-reveal="rise">
                <h3 className={Style.cell_title}>{s.name}</h3>
                <p className={Style.cell_text}>{s.line}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
