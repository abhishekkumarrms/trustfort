import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { useContent } from '@/cms/store'
import { PageIntro } from '@/components/figma/PageIntro'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { linesGroup } from '@/assets/figma'
import { ServiceList } from './components/ServiceList'
import Style from './ServicesPage.module.css'

/* Figma: web-design › Desktop - 64 */
export function ServicesPage() {
  const ref = useRef<HTMLElement>(null)
  const { sections, services } = useContent('pages/services')
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      {sections.intro && <PageIntro title={sections.intro.heading} text={sections.intro.text} />}

      <ServiceList services={services} />

      <div className={Style.closing}>
        <ClosingStatement />
      </div>

      <div className={Style.lines} aria-hidden="true" data-reveal="wipe">
        <img src={linesGroup} alt="" />
      </div>
    </main>
  )
}
