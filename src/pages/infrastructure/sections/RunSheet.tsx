import { cues } from '../infrastructure.data'
import Style from './Minimal.module.css'

export function RunSheet() {
  return (
    <section className={Style.section} data-section="runsheet" aria-labelledby="run-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="run-title" className={Style.title} data-reveal="title">
            Run of show. <span className={Style.muted}>Every project follows the same six cues.</span>
          </h2>
          <ol className={Style.steps}>
            {cues.map((row) => (
              <li key={row.cue} className={Style.step} data-reveal="rise">
                <h3 className={Style.step_title}>{row.stage}</h3>
                <p className={Style.step_text}>{row.action}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
