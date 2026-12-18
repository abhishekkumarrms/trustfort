import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { PageIntro } from '@/components/figma/PageIntro'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { MaskedImage } from '@/components/figma/MaskedImage'
import { maskWorkFeature, photoWorkFeature, rule } from '@/assets/figma'
import { WorkGrid } from './components/WorkGrid'
import Style from './WorksPage.module.css'

/* Figma: web-design › Desktop - 62. Each card opens that project in the endless feed (/works/:id). */
export function WorksPage() {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      <PageIntro
        title={
          <>
            Work that people experienced,
            <br />
            remembered and shared.
          </>
        }
        text="Every project has a different audience and operating environment. TrustFort brings the same disciplined approach to each: understand the objective, control production and deliver confidently on the ground."
      />

      <MaskedImage
        className={Style.feature}
        src={photoWorkFeature}
        w={1321.904}
        h={880.719}
        masks={[{ src: maskWorkFeature, x: 54.078, y: 264.76, w: 1214, h: 506 }]}
        alt="A band performing on a stage with purple and yellow show lighting"
        data-reveal="image"
        data-section="feature"
      />

      <WorkGrid />

      <div className={Style.closing}>
        <ClosingStatement />
      </div>

      <img className={Style.rule} src={rule} alt="" aria-hidden="true" data-reveal="wipe" />
    </main>
  )
}
