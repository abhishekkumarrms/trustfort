import type { InfrastructureSections } from '@/cms/types'
import Style from './Minimal.module.css'

/** "From file to floor": the in-house stations, pre-press to installation. */
export function ProductionLine({ content }: { content: InfrastructureSections['stations'] }) {
  return (
    <section className={Style.section} data-section="line" aria-labelledby="line-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="line-title" className={Style.title} data-reveal="title">
            {content.title} <span className={Style.muted}>{content.title_muted}</span>
          </h2>
          <ul className={`${Style.grid} ${Style.grid_four}`}>
            {content.items.map((s) => (
              <li key={s.name} className={Style.cell} data-reveal="rise">
                <h3 className={Style.cell_title}>{s.name}</h3>
                <p className={Style.cell_text}>{s.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
