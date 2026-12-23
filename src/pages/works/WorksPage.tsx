import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { useContent } from '@/cms/store'
import { PageIntro } from '@/components/figma/PageIntro'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { MaskedImage } from '@/components/figma/MaskedImage'
import { maskWorkFeature, rule } from '@/assets/figma'
import { WorkGrid } from './components/WorkGrid'
import Style from './WorksPage.module.css'

/* Figma: web-design › Desktop - 62. Each card opens that project in the endless feed (/works/:id). */
export function WorksPage() {
  const ref = useRef<HTMLElement>(null)
  const { intro, feature } = useContent('pages/works').sections
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      {intro && <PageIntro title={intro.heading} text={intro.text} />}

      {feature?.image && (
        <MaskedImage
          className={Style.feature}
          media={feature.image}
          crop={{ zoom: 1.09, x: 50, y: 71 }}
          masks={[{ src: maskWorkFeature, w: 1214, h: 506 }]}
          sizes="100vw"
          data-reveal="image"
          data-section="feature"
        />
      )}

      <WorkGrid />

      <div className={Style.closing}>
        <ClosingStatement />
      </div>

      <img className={Style.rule} src={rule} alt="" aria-hidden="true" data-reveal="wipe" />
    </main>
  )
}
