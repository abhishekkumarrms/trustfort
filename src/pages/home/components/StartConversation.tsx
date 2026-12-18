import { useRef } from 'react'
import { Link } from 'react-router'
import { gsap, useGSAP, scrubOnce } from '@/lib/gsap'
import { LogoMark } from '@/components/icon'
import fallbackPhoto from '@/assets/featured/03.png'
import Style from './StartConversation.module.css'

/* Photo for the CTA row: drop it into src/assets/conversation/ (see README there). */
const photos = import.meta.glob<string>('@/assets/conversation/*.{png,jpg,jpeg,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const photo = Object.values(photos)[0] ?? fallbackPhoto

const heading = ['One', 'partner.', 'Every', 'moving', 'part.']
const cta = ['Let’s', 'Start', 'a', 'Conversation']

/**
 * Home page's "One partner" block + "Let's Start a Conversation" row.
 * `ctaOnly` renders just the conversation row; the site footer uses it on every other page so
 * they all end the same way as the home page.
 */
export function StartConversation({ ctaOnly = false }: { ctaOnly?: boolean } = {}) {
  const sectionRef = useRef<HTMLElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = sectionRef.current
      const top = topRef.current
      const bottom = bottomRef.current
      if (!root || !bottom) return
      const q = (sel: string) => root.querySelectorAll(sel)

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        /* ---------- Red block: rises open, the mark lifts into place ---------- */
        if (top) {
        gsap
          .timeline({
            scrollTrigger: scrubOnce({ trigger: top, start: 'top 85%', end: 'top 25%', scrub: 1 }),
          })
          .fromTo(
            '[data-sc="block"]',
            { clipPath: 'inset(100% 0% 0% 0%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none' },
          )
          .fromTo(
            '[data-sc="mark"]',
            { yPercent: 60, scale: 0.7, rotate: -10 },
            { yPercent: 0, scale: 1, rotate: 0, ease: 'none' },
            0,
          )

        gsap
          .timeline({ scrollTrigger: { trigger: top, start: 'top 70%', once: true } })
          .from(q('[data-sc="word"]'), { yPercent: 115, duration: 1.1, ease: 'loader', stagger: 0.06 })
          .from(
            q('[data-sc="fade"]'),
            { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1 },
            '-=0.6',
          )
        }

        /* ---------- CTA row ---------- */
        gsap.fromTo(
          '[data-sc="rule"]',
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: scrubOnce({ trigger: bottom, start: 'top 95%', end: 'top 60%', scrub: 1 }),
          },
        )

        gsap
          .timeline({ scrollTrigger: { trigger: bottom, start: 'top 80%', once: true } })
          .from(q('[data-sc="cword"]'), { yPercent: 115, duration: 1.1, ease: 'loader', stagger: 0.07 })
          .from('[data-sc="button"]', { y: 20, opacity: 0, duration: 0.8, ease: 'power3.out' }, '-=0.6')

        gsap
          .timeline({
            scrollTrigger: scrubOnce({ trigger: bottom, start: 'top 90%', end: 'top 40%', scrub: 1 }),
          })
          .fromTo(
            '[data-sc="photo"]',
            { clipPath: 'inset(0% 0% 0% 100%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none' },
          )
          .fromTo('[data-sc="photo-img"]', { scale: 1.35 }, { scale: 1, ease: 'none' }, 0)
      })
    },
    { scope: sectionRef },
  )

  return (
    <section
      data-section="start-conversation"
      ref={sectionRef}
      className={ctaOnly ? `${Style.section} ${Style.cta_only}` : Style.section}
      aria-labelledby="start-conversation-title"
    >
      {/* ---------- One partner ---------- */}
      {!ctaOnly && (
      <div ref={topRef} className={Style.top}>
        <div data-sc="block" className={Style.block}>
          <span data-sc="mark" className={Style.mark_wrap}>
            <LogoMark className={Style.mark} />
          </span>
        </div>

        <div className={Style.intro}>
          <h2 className={Style.title}>
            {heading.map((word, i) => (
              <span key={`${word}-${i}`} className={Style.mask}>
                <span data-sc="word" className={Style.word}>
                  {word}
                </span>
              </span>
            ))}
            <span data-sc="fade" className={Style.tagline}>
              From the first brief
              <br />
              to the final handover.
            </span>
          </h2>

          <p data-sc="fade" className={Style.text}>
            Ideas become memorable experiences only when design, production, technology and operations move
            together. TrustFort combines all four, giving clients clear ownership and fewer hand-offs.
          </p>
        </div>
      </div>
      )}

      {/* ---------- Let's start a conversation ---------- */}
      <div ref={bottomRef} className={Style.bottom}>
        <span data-sc="rule" className={Style.rule} aria-hidden="true" />

        <div className={Style.cta}>
          <h2 id="start-conversation-title" className={Style.cta_title}>
            {cta.map((word) => (
              <span key={word} className={Style.mask}>
                <span data-sc="cword" className={Style.word}>
                  {word}
                </span>
              </span>
            ))}
          </h2>

          <Link data-sc="button" to="/contact" className={Style.button}>
            <span className={Style.button_label}>Start a Project</span>
            <span className={Style.button_arrow} aria-hidden="true">
              →
            </span>
          </Link>

          <div data-sc="photo" className={Style.photo}>
            <img data-sc="photo-img" src={photo} alt="Performer on stage at an event produced by TrustFort" />
          </div>
        </div>
      </div>
    </section>
  )
}
