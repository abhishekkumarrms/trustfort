import type { InfrastructureSections } from '@/cms/types'
import Style from './Minimal.module.css'

export function RunSheet({ content }: { content: InfrastructureSections['run-sheet'] }) {
  return (
    <section className={Style.section} data-section="runsheet" aria-labelledby="run-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="run-title" className={Style.title} data-reveal="title">
            {content.title} <span className={Style.muted}>{content.title_muted}</span>
          </h2>
          <ol className={Style.steps}>
            {content.items.map((row) => (
              <li key={row.name} className={Style.step} data-reveal="rise">
                <h3 className={Style.step_title}>{row.name}</h3>
                <p className={Style.step_text}>{row.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
