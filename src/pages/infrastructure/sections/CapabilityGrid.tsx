import type { InfrastructureSections } from '@/cms/types'
import Style from './Minimal.module.css'

export function CapabilityGrid({ content }: { content: InfrastructureSections['capabilities'] }) {
  return (
    <section className={Style.section} data-section="capabilities" aria-labelledby="cap-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="cap-title" className={Style.title} data-reveal="title">
            {content.title} <span className={Style.muted}>{content.title_muted}</span>
          </h2>
          <p className={Style.body} data-reveal="rise">
            {content.text}
          </p>
          <ul className={Style.grid}>
            {content.items.map((item) => (
              <li key={item.name} className={Style.cell} data-reveal="rise">
                <h3 className={Style.cell_title}>{item.name}</h3>
                <p className={Style.cell_text}>{item.text}</p>
                {item.note && <p className={Style.cell_note}>{item.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
