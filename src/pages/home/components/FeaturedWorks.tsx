import { useRef } from 'react'
import { Link } from 'react-router'
import type { HomeSections } from '@/cms/types'
import { Lines, oneLine, Photo } from '@/cms/ui'
import { gsap, useGSAP, scrubOnce } from '@/lib/gsap'
import Style from './FeaturedWorks.module.css'

/* Grid rhythm from the Figma frame: pairs, with the odd tile across the full width. */
const isFull = (i: number, count: number) => count % 2 === 1 && i === (count === 1 ? 0 : 2)

export function FeaturedWorks({ content }: { content: HomeSections['featured-works'] }) {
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
          {content.heading.split(/\s+/).map((word) => (
            <span key={word} className={Style.mask}>
              <span data-fw="word" className={Style.word}>
                {word}
              </span>
            </span>
          ))}
        </h2>
        <p className={Style.tagline}>
          <Lines text={content.tagline} />
        </p>
      </header>

      <div className={Style.grid}>
        {content.projects.map((project, i, all) => (
          <figure key={project.id} data-fw="tile" className={`${Style.tile} ${isFull(i, all.length) ? Style.tileFull : Style.tileHalf}`}>
            <Photo
              media={project.hero}
              crop={project.hero_crop}
              data-fw="img"
              className={Style.img}
              sizes={isFull(i, all.length) ? '100vw' : '(max-width: 760px) 100vw, 50vw'}
              loading="lazy"
            />
            {/* hover details: each line slides up out of its own mask, one after another */}
            <figcaption className={Style.info}>
              {[
                [Style.info_meta, project.category],
                [Style.info_title, oneLine(project.title)],
                [Style.info_detail, project.card_text],
              ].map(
                ([style, text]) =>
                  text && (
                    <span key={style} className={Style.info_line}>
                      <span className={`${Style.info_inner} ${style}`}>{text}</span>
                    </span>
                  ),
              )}
            </figcaption>
            <Link to={`/works/${project.slug}`} className={Style.tile_link} aria-label={oneLine(project.title)} />
          </figure>
        ))}
      </div>

      {content.link_label && (
        <p className={Style.more}>
          <Link to="/works">{content.link_label} →</Link>
        </p>
      )}
    </section>
  )
}
