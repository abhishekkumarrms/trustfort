import { useRef } from 'react'
import { gsap, useGSAP, scrubOnce, ScrollTrigger } from '@/lib/gsap'
import Style from './WhatWeDo.module.css'

/* ---------- Photos ----------
   src/assets/services/ holds one photo per service, sorted by file name (01 … 05). */
const photos = import.meta.glob<string>('@/assets/services/*.{png,jpg,jpeg,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const images = Object.keys(photos).sort().map((key) => photos[key])

const services = [
  {
    title: 'Event Production & MICE',
    text: 'End-to-end production for conferences, AGMs, corporate events, dealer meets, destination programmes and formal institutional gatherings.',
  },
  {
    title: 'Exhibitions & Pavilions',
    text: 'Design, fabrication and management of pavilions, custom stalls and visitor environments-from spatial planning to installation and handover.',
  },
  {
    title: 'BTL & Brand Activations',
    text: 'On-ground programmes that connect brands directly with customers, partners and communities through consistent execution and reporting.',
  },
  {
    title: 'Packaging Solutions',
    text: 'Custom packaging for campaigns, gifting, launches and event requirements-planned from artwork and prototyping through kitting and dispatch.',
  },
  {
    title: 'Merchandise & Promotional Products',
    text: 'Branded products that extend visibility beyond an event or campaign, with controlled sourcing, sampling, quality, packaging and distribution.',
  },
]

export function WhatWeDo() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const root = sectionRef.current
      if (!root) return
      const head = root.querySelector<HTMLElement>('[data-wwd="head"]')!
      const cards = gsap.utils.toArray<HTMLElement>('[data-wwd="card"]', root)
      const last = cards[cards.length - 1]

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
          What we do
        </h2>
        <p className={Style.tagline}>
          Five focused services.
          <br />
          One integrated team.
        </p>
      </header>

      <div className={Style.stack}>
        {services.map((service, i) => (
          <article key={service.title} data-wwd="card" className={Style.card} style={{ zIndex: i + 1 }}>
            <div className={Style.inner}>
              <div className={Style.copy}>
                <h3 data-wwd="line" className={Style.title}>
                  {service.title}
                </h3>
                <p data-wwd="line" className={Style.text}>
                  {service.text}
                </p>
              </div>
              <div className={Style.media}>
                {images[i] ? (
                  <img data-wwd="img" className={Style.img} src={images[i]} alt={service.title} />
                ) : null}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
