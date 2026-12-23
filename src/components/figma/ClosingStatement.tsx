import { useContent } from '@/cms/store'
import { Lines } from '@/cms/ui'
import Style from './ClosingStatement.module.css'

/** The closing statement on the Work, Services, Clients and Contact pages (Settings → Call to action). */
export function ClosingStatement() {
  const { closing_title, closing_text } = useContent('site').cta
  if (!closing_title) return null
  return (
    <section className={Style.closing} aria-labelledby="closing-statement-title" data-section="closing">
      <h2 id="closing-statement-title" className={Style.title} data-reveal="title">
        <Lines text={closing_title} />
      </h2>
      {closing_text && (
        <p className={Style.text} data-reveal="rise">
          {closing_text}
        </p>
      )}
    </section>
  )
}
