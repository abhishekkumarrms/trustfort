import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { PageIntro } from '@/components/figma/PageIntro'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { linesGroup } from '@/assets/figma'
import { ServiceList } from './components/ServiceList'
import Style from './ServicesPage.module.css'

/* Figma: web-design › Desktop - 64 */
export function ServicesPage() {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      <PageIntro
        title={
          <>
            Five focused services.
            <br />
            One integrated team.
          </>
        }
        text="TrustFort supports brands and institutions from concept development and production to on-ground implementation, fulfilment and documentation."
      />

      <ServiceList />

      <div className={Style.closing}>
        <ClosingStatement />
      </div>

      <div className={Style.lines} aria-hidden="true" data-reveal="wipe">
        <img src={linesGroup} alt="" />
      </div>
    </main>
  )
}
