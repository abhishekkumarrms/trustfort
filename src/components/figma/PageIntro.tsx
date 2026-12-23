import { Lines } from '@/cms/ui'
import { line1, line2, line3, line4 } from '@/assets/figma'
import Style from './PageIntro.module.css'

interface PageIntroProps {
  /** a line break in the title starts a new line on wide screens */
  title: string
  text?: string
}

/** Inner-page opener: large headline, short intro and the four full-bleed rules under it. */
export function PageIntro({ title, text }: PageIntroProps) {
  return (
    <header className={Style.intro} data-section="intro">
      <div className={Style.copy}>
        <h1 className={Style.title} data-reveal="title"><Lines text={title} /></h1>
        {text && <p className={Style.text} data-reveal="rise">{text}</p>}
      </div>
      <div className={Style.lines} aria-hidden="true" data-reveal="wipe">
        {[line1, line2, line3, line4].map((src, i) => (
          <img key={src} className={Style.line} src={src} alt="" style={{ top: `calc(${i * 20} * var(--s))` }} />
        ))}
      </div>
    </header>
  )
}
