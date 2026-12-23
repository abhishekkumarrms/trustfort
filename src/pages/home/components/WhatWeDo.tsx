import { useRef } from 'react'
import type { HomeSections } from '@/cms/types'
import { Lines, Photo } from '@/cms/ui'
import { gsap, useGSAP, scrubOnce, ScrollTrigger } from '@/lib/gsap'
import Style from './WhatWeDo.module.css'

export function WhatWeDo({ content }: { content: HomeSections['services'] }) {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const root = sectionRef.current
      if (!root) return
      const head = root.querySelector<HTMLElement>('[data-wwd="head"]')!
      const cards = gsap.utils.toArray<HTMLElement>('[data-wwd="card"]', root)
      const last = cards[cards.length - 1]
      if (!last) return

      /* The cards fill the screen below the sticky header, so they need its height */
      const headH = () => head.offsetHeight
      const setHeadVar = () => root.style.setProperty('--wwd-head-h', `${headH()}px`)
      setHeadVar()
      ScrollTrigger.addEventListener('refreshInit', setHeadVar)

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        /* Sticky header: "What we do / Five focused services…" is held at the top of the screen
           from when it gets there until the last card has arrived, then leaves with the stack. */
        ScrollTrigger.create({
          trigger: head,
          start: 'top top',
          endTrigger: last,
          end: () => `top ${headH()}`,
          pin: true,
          pinSpacing: false,
        })

        cards.forEach((card, i) => {
          /* Stacking: each card is held in place (pinned) just under the header and stays
             exactly there while the next card slides up over it. They all release together
             once the last card has arrived. pinSpacing must be false so the next card keeps
             scrolling up underneath instead of waiting for the pin to end. */
          if (i < cards.length - 1) {
            ScrollTrigger.create({
              trigger: card,
              start: () => `top ${headH()}`,
              endTrigger: last,
              end: () => `top ${headH()}`,
              pin: true,
              pinSpacing: false,
            })
          }

          // The incoming tile's photo and copy settle while it slides up.
          const img = card.querySelector<HTMLElement>('[data-wwd="img"]')
          if (img) {
            gsap.fromTo(
              img,
              // y: 0 on both ends clears any pixel offset left behind when the transform is re-read
              // after a ScrollTrigger refresh (it showed up as photos stuck ~54px low)
              { y: 0, yPercent: 12, scale: 1.12 },
              {
                y: 0,
                yPercent: 0,
                scale: 1,
                ease: 'none',
                // ends where the card stops (just under the sticky header), so the photo fully settles
                scrollTrigger: scrubOnce({ trigger: card, start: 'top bottom', end: () => `top ${headH()}`, scrub: 1 }),
              },
            )
          }
          gsap.fromTo(
            card.querySelectorAll('[data-wwd="line"]'),
            { y: 0, yPercent: 40, opacity: 0 },
            {
              y: 0,
              yPercent: 0,
              opacity: 1,
              stagger: 0.06,
              ease: 'none',
              // finishes a little before the card stops under the sticky header, so the text ends fully opaque
              scrollTrigger: scrubOnce({ trigger: card, start: 'top 75%', end: () => `top ${headH() + 60}`, scrub: 1 }),
            },
          )
        })
      })

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', setHeadVar)
        mm.revert()
      }
    },
    { scope: sectionRef },
  )

  return (
    <section data-section="what-we-do" ref={sectionRef} className={Style.section} aria-labelledby="what-we-do-title">
      <header className={Style.head} data-wwd="head">
        <h2 id="what-we-do-title" className={Style.heading}>
          {content.heading}
        </h2>
        <p className={Style.tagline}>
          <Lines text={content.tagline} />
        </p>
      </header>

      <div className={Style.stack}>
        {content.items.map((service, i) => (
          <article key={service.name} data-wwd="card" className={Style.card} style={{ zIndex: i + 1 }}>
            <div className={Style.inner}>
              <div className={Style.copy}>
                <h3 data-wwd="line" className={Style.title}>
                  {service.name}
                </h3>
                <p data-wwd="line" className={Style.text}>
                  {service.description}
                </p>
              </div>
              <div className={Style.media}>
                <Photo media={service.image} data-wwd="img" className={Style.img} sizes="(max-width: 760px) 100vw, 50vw" loading="lazy" />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
