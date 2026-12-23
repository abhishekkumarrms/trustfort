import { Fragment, useRef } from 'react'
import photo from '@/assets/handover/handover-photo.jpeg'
import { Slideshow } from '@/cms/Slideshow'
import type { CarouselContent } from '@/cms/types'
import { lines, srcSet } from '@/cms/ui'
import { gsap, useGSAP } from '@/lib/gsap'
import Style from './Handover.module.css'

/* Shown while no photographs are published. */
const original: CarouselContent['images'] = [
  { image: { id: 'handover', kind: 'image', alt: '', width: null, height: null, url: photo }, alt: 'Dignitaries on stage at a government event produced by TrustFort' },
]

/** The heading: every letter sits in its own mask and rises out of it (same build as x2ycreative.com). */
function Title({ text }: { text: string }) {
  return (
    <h2 className={Style.title} id="handover-title">
      {lines(text).map((line) => (
        <span key={line} className={Style.line}>
          <span className={Style.sr_only}>{line} </span>
          <span aria-hidden="true">
            {line.split(' ').map((word, i, words) => (
              <Fragment key={i}>
                <span className={Style.word}>
                  {[...word].map((char, j) => (
                    <span key={j} className={Style.mask}>
                      <span className={Style.char} data-h="char">
                        {char}
                      </span>
                    </span>
                  ))}
                </span>
                {i < words.length - 1 && ' '}
              </Fragment>
            ))}
          </span>
        </span>
      ))}
    </h2>
  )
}

/** Photo width before it grows, as a share of the screen width (x2ycreative.com uses ~30%). */
const START_WIDTH = 0.3

export function Handover({ content }: { content: CarouselContent }) {
  const published = content.images.filter((row) => row.image)
  const photos = published.length ? published : original
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return
      const stage = section.querySelector<HTMLElement>('[data-h="stage"]')!
      const media = section.querySelector<HTMLElement>('[data-h="media"]')!
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        /* Heading: letters rise from 50% down and fade in.
           Values taken from x2ycreative.com: 1.2s, power3.out, 0.3s spread across all letters. */
        gsap.fromTo(
          section.querySelectorAll('[data-h="char"]'),
          { yPercent: 50, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 1.2,
            ease: 'power3.out',
            stagger: { amount: 0.3 },
            force3D: true,
            scrollTrigger: { trigger: section, start: 'top 80%', once: true },
          },
        )

        /* Paragraph: same rise, by word */
        gsap.fromTo(
          section.querySelectorAll('[data-h="pword"]'),
          { yPercent: 50, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 1.2,
            ease: 'power3.out',
            stagger: { amount: 0.5 },
            scrollTrigger: { trigger: section.querySelector('[data-h="text"]'), start: 'top 90%', once: true },
          },
        )
      })

      /* Photo grow. The stage (a full-screen box with the photo centred in it) is PINNED
         (position: fixed) for the whole grow, so the browser holds it still and scrolling
         cannot move it. JavaScript only changes the scale.
         (The previous version let the photo scroll with the page and pushed it back down with a
         transform every frame; that per-frame correction is what showed up as a wobble.) */
      mm.add('(min-width: 701px) and (prefers-reduced-motion: no-preference)', () => {
        const startScale = () => (window.innerWidth * START_WIDTH) / media.offsetWidth

        gsap
          .timeline({
            scrollTrigger: {
              trigger: stage,
              start: 'top top', // the photo's centre has reached the screen centre
              end: () => `+=${window.innerWidth * 0.44}`, // grow distance, same as x2ycreative.com
              pin: true,
              scrub: true,
              invalidateOnRefresh: true,
            },
          })
          .fromTo(
            media,
            { xPercent: -50, yPercent: -50, x: 0, y: 0, scale: startScale },
            { scale: 1, ease: 'none', force3D: true },
          )
      })

      return () => mm.revert()
    },
    { scope: sectionRef },
  )

  return (
    <section data-section="handover" ref={sectionRef} className={Style.handover} aria-labelledby="handover-title">
      <div className={Style.header}>
        <Title text={content.heading} />
      </div>

      {/* full-screen stage, pinned while the photo grows from 30% to 80% of the screen width */}
      <div className={Style.stage} data-h="stage">
        <div className={Style.media} data-h="media">
          <Slideshow
            slides={photos.map(({ image, alt }) => ({ src: image!.url, srcSet: srcSet(image!), alt }))}
            label="Event photographs"
            start={content.start_index}
            duration={content.duration_ms}
            transition={content.transition}
            transitionTime={content.transition_ms}
            autoplay={content.autoplay}
            manual={content.manual}
            sizes="(max-width: 700px) 100vw, 80vw"
          />
        </div>
      </div>

      {content.text && (
        <p className={Style.text} data-h="text">
          {content.text.split(/\s+/).map((word, i) => (
            <span key={i} className={Style.pword} data-h="pword">
              {word}{' '}
            </span>
          ))}
        </p>
      )}
    </section>
  )
}
