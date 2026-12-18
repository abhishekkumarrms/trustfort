import { Fragment, useRef, type PointerEvent } from 'react'
import { gsap, useGSAP, scrubOnce } from '@/lib/gsap'
import Style from './About.module.css'

const stats = [
  { count: 50, text: 'Events Delivered' },
  { count: 78, text: 'Brands & Institutions' },
  { count: 36, text: 'Cities Reached' },
  { count: 10, text: 'Years of Experience' },
]

const copy =
  'TrustFort is an experiential marketing and event management company delivering memorable brand experiences across events, MICE, BTL activations, institutional engagements, branding and production.'

/** One masked line, split into characters that rise in one after another. */
function Chars({ text }: { text: string }) {
  return (
    <>
      <span className={Style.sr_only}>{text} </span>
      <span className={Style.mask} aria-hidden="true">
      {text.split(' ').map((word, i, words) => (
        <Fragment key={i}>
          <span className={Style.word}>
            {[...word].map((char, j) => (
              <span key={j} className={Style.char} data-a="char">
                {char}
              </span>
            ))}
          </span>
          {/* the space sits between words, outside the inline-block, so it is kept */}
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
      </span>
    </>
  )
}

/** Soft highlight that follows the pointer across a stat card. */
const trackPointer = (e: PointerEvent<HTMLLIElement>) => {
  const card = e.currentTarget
  const r = card.getBoundingClientRect()
  card.style.setProperty('--mx', `${e.clientX - r.left}px`)
  card.style.setProperty('--my', `${e.clientY - r.top}px`)
}

export function About() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return
      const intro = section.querySelector('[data-a="intro"]')
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        /* 1. Label and heading: characters rise out of their lines with a slight tilt */
        gsap
          .timeline({ scrollTrigger: { trigger: intro, start: 'top 78%', once: true } })
          .from(section.querySelectorAll('[data-a="label"] [data-a="char"]'), {
            yPercent: 120,
            duration: 0.9,
            ease: 'power3.out',
            stagger: 0.025,
          })
          .from(
            section.querySelectorAll('[data-a="title"] [data-a="char"]'),
            {
              yPercent: 120,
              rotate: 8,
              duration: 1.1,
              ease: 'loader',
              stagger: { each: 0.018 },
            },
            0.05,
          )
          .from(
            section.querySelector('[data-a="link"]'),
            { y: 16, opacity: 0, duration: 0.8, ease: 'power3.out' },
            '-=0.5',
          )

        /* 2. Paragraph: words light up as you scroll through it */
        gsap.fromTo(
          section.querySelectorAll('[data-a="pword"]'),
          { opacity: 0.14 },
          {
            opacity: 1,
            ease: 'none',
            stagger: 0.1,
            scrollTrigger: scrubOnce({ trigger: intro, start: 'top 70%', end: 'bottom 40%', scrub: 0.6 }),
          },
        )

        /* 3. Depth: the copy column drifts a little slower than the label */
        gsap.fromTo(
          section.querySelector('[data-a="body"]'),
          { y: 50 },
          {
            y: -30,
            ease: 'none',
            scrollTrigger: { trigger: intro, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        )
      })

      return () => mm.revert()
    },
    { scope: sectionRef },
  )

  return (
    <section data-section="about" ref={sectionRef} className={Style.section} aria-labelledby="about-title">
      <div className={Style.intro} data-a="intro">
        <p className={Style.eyebrow} data-a="label">
          <Chars text="About Us" />
        </p>

        <div className={Style.body} data-a="body">
          <h2 id="about-title" className={Style.title} data-a="title">
            <Chars text="We Create Experiences" />
            <Chars text="That People Remember." />
          </h2>

          <p className={Style.text}>
            {copy.split(' ').map((word, i) => (
              <span key={i} data-a="pword">
                {word}{' '}
              </span>
            ))}
          </p>

          <div className={Style.link_wrap} data-a="link">
              <a className={Style.link} href="/about">
                <span className={Style.link_label}>Learn More</span>
                <span className={Style.arrow_box} aria-hidden="true">
                  <svg className={Style.arrow} width="16" height="10" viewBox="0 0 16 10" fill="none">
                    <path d="M0 5H14.5M10.5 1L14.5 5L10.5 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <svg className={Style.arrow} width="16" height="10" viewBox="0 0 16 10" fill="none">
                    <path d="M0 5H14.5M10.5 1L14.5 5L10.5 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </a>
          </div>
        </div>
      </div>

      <ul className={Style.stats} data-a="stats">
        {stats.map((stat) => (
          <li key={stat.text} data-a="card" className={Style.card} onPointerMove={trackPointer}>
            <p className={Style.count}>
              {stat.count}
              <span className={Style.plus}>+</span>
            </p>
            <p className={Style.label}>
              {stat.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
