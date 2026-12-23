import { useEffect, useRef, useState } from 'react'
import type { InfrastructureSections } from '@/cms/types'
import { lines } from '@/cms/ui'
import { gsap, useGSAP } from '@/lib/gsap'
import { onPreloaderDone } from '@/lib/preloader'
import { StageRig } from '@/components/stage_rig/StageRig'
import Style from './InfraHero.module.css'

export function InfraHero({ content }: { content: InfrastructureSections['hero'] }) {
  const ref = useRef<HTMLElement>(null)
  // the rig starts building once the preloader has lifted, so it is never built behind the curtain
  const [live, setLive] = useState(false)
  useEffect(() => onPreloaderDone(() => setLive(true)), [])

  useGSAP(
    () => {
      const root = ref.current
      if (!root) return
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ paused: true })
        tl.from(root.querySelectorAll('[data-ih="word"]'), { yPercent: 115, duration: 1.1, ease: 'loader', stagger: 0.07 }, 0.2)
          .from(root.querySelectorAll('[data-ih="fade"]'), { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1 }, 0.6)

        // play once the preloader curtain starts lifting
        return onPreloaderDone(() => tl.play())
      })

      return () => mm.revert()
    },
    { scope: ref },
  )

  return (
    <section ref={ref} className={Style.hero} data-section="hero" aria-labelledby="infra-title">
      {/* live stage rig behind the whole hero: builds itself, then holds steady with only a gentle drift */}
      <StageRig
        active={live}
        className={Style.rig}
        startDelay={1.2}
        pointer="window"
        scrollLinked
        zoom={1.15}
        originY={0.68}
        motion={0.3}
        angle={0.28}
      />
      <span className={Style.veil} aria-hidden="true" />

      <div className={Style.inner}>
        {content.eyebrow && <p data-ih="fade" className={Style.eyebrow}>{content.eyebrow}</p>}
        <h1 id="infra-title" className={Style.title}>
          {lines(content.heading).map((line) => (
            <span key={line} className={Style.line}>
              {line.split(/\s+/).map((word) => (
                <span key={word} className={Style.mask}>
                  <span data-ih="word" className={Style.word}>
                    {word}
                  </span>
                </span>
              ))}
            </span>
          ))}
        </h1>
        <p data-ih="fade" className={Style.lead}>
          {content.text}
        </p>
        {content.proof && <p data-ih="fade" className={Style.proof}>{content.proof}</p>}
      </div>
    </section>
  )
}
