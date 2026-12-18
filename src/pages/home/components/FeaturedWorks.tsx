import { useRef } from 'react'
import { gsap, useGSAP, scrubOnce } from '@/lib/gsap'
import Style from './FeaturedWorks.module.css'

/* ---------- Photos ----------
   Drop the five photos into src/assets/featured/ named 01.jpg … 05.jpg (see README there). */
const photos = import.meta.glob<string>('@/assets/featured/*.{png,jpg,jpeg,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const images = Object.keys(photos).sort().map((key) => photos[key])

/* Grid rhythm from the Figma frame: two tiles, one full-width tile, two tiles.
   `info` is the text that slides in on hover. These are descriptive placeholders written from the
   photos: replace them with the real project names and details. */
const tiles = [
  {
    variant: 'half',
    alt: 'Stage with fireworks and a crowd at an outdoor festival',
    info: { meta: 'Live Events · Festival', title: 'Open-air festival main stage', detail: 'Stage build, lighting, pyro and crowd flow' },
  },
  {
    variant: 'half',
    alt: 'Dignitaries seated at an international government summit',
    info: { meta: 'MICE · Government', title: 'International government summit', detail: 'Protocol, seating, AV and delegate management' },
  },
  {
    variant: 'full',
    alt: 'Band performing on a large concert stage',
    info: { meta: 'Concerts · Live Production', title: 'Large-format concert stage', detail: 'Staging, sound, LED screens and show calling' },
  },
  {
    variant: 'half',
    alt: 'Branded exhibition stage with large screens',
    info: { meta: 'Exhibitions · Brand Stage', title: 'Branded exhibition stage', detail: 'Design, fabrication and on-site management' },
  },
  {
    variant: 'half',
    alt: 'Group of guests smiling at a corporate event',
    info: { meta: 'Corporate · Hospitality', title: 'Corporate celebration evening', detail: 'Guest experience, décor and hospitality' },
  },
] as const

const heading = ['Featured', 'Works']

export function FeaturedWorks() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const root = sectionRef.current
      if (!root) return

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Heading words rise out of their masks once the section comes in.
        gsap.from(root.querySelectorAll('[data-fw="word"]'), {
          yPercent: 115,
          duration: 1.1,
          ease: 'loader',
          stagger: 0.08,
          scrollTrigger: { trigger: root, start: 'top 75%', once: true },
        })

        root.querySelectorAll<HTMLElement>('[data-fw="tile"]').forEach((tile) => {
          // Each tile is uncovered from the bottom edge up, scrubbed with the scroll.
          gsap.fromTo(
            tile,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: scrubOnce({ trigger: tile, start: 'top 98%', end: () => (window.innerWidth < 761 ? 'top 70%' : 'top 45%'), scrub: 1, invalidateOnRefresh: true }),
            },
          )

          // The photo settles from a close zoom while it is revealed.
          const img = tile.querySelector<HTMLElement>('[data-fw="img"]')
          if (img) {
            gsap.fromTo(
              img,
              { scale: 1.35, yPercent: 8 },
              {
                scale: 1,
                yPercent: 0,
                ease: 'none',
                scrollTrigger: scrubOnce({ trigger: tile, start: 'top 95%', end: 'bottom 40%', scrub: 1 }),
              },
            )
          }
        })
      })
    },
    { scope: sectionRef },
  )

  return (
    <section data-section="featured-works" ref={sectionRef} className={Style.section} aria-labelledby="featured-works-title">
      <header className={Style.head}>
        <h2 id="featured-works-title" className={Style.title}>
          {heading.map((word) => (
            <span key={word} className={Style.mask}>
              <span data-fw="word" className={Style.word}>
                {word}
              </span>
            </span>
          ))}
        </h2>
        <p className={Style.tagline}>
          Work that moves
          <br />
          people and brands.
        </p>
      </header>

      <div className={Style.grid}>
        {tiles.map((tile, i) =>
          images[i] ? (
            <figure
              key={tile.alt}
              data-fw="tile"
              className={`${Style.tile} ${tile.variant === 'full' ? Style.tileFull : Style.tileHalf}`}
            >
              <img data-fw="img" className={Style.img} src={images[i]} alt={tile.alt} loading="lazy" />
              {/* hover details: each line slides up out of its own mask, one after another */}
              <figcaption className={Style.info}>
                <span className={Style.info_line}>
                  <span className={`${Style.info_inner} ${Style.info_meta}`}>{tile.info.meta}</span>
                </span>
                <span className={Style.info_line}>
                  <span className={`${Style.info_inner} ${Style.info_title}`}>{tile.info.title}</span>
                </span>
                <span className={Style.info_line}>
                  <span className={`${Style.info_inner} ${Style.info_detail}`}>{tile.info.detail}</span>
                </span>
              </figcaption>
            </figure>
          ) : null,
        )}
      </div>

      <p className={Style.more}>Explore our Project →</p>
    </section>
  )
}
