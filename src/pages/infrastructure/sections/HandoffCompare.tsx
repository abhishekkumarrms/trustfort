import type { InfrastructureSections } from '@/cms/types'
import Style from './Minimal.module.css'

export function HandoffCompare({ content }: { content: InfrastructureSections['handoffs'] }) {
  return (
    <section className={Style.section} data-section="handoffs" aria-labelledby="handoff-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="handoff-title" className={Style.title} data-reveal="title">
            {content.title} <span className={Style.muted}>{content.title_muted}</span>
          </h2>
          <p className={Style.body} data-reveal="rise">
            {content.text}
          </p>
          <ul className={Style.flow} data-reveal="rise" aria-label="Everything under one roof">
            {content.labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
            {content.result && <li className={Style.flow_end}>{content.result}</li>}
          </ul>
        </div>
      </div>
    </section>
  )
}
