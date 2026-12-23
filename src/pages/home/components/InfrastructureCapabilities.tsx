import { useRef } from 'react'
import type { HomeSections } from '@/cms/types'
import { CmsLink, Lines, Photo } from '@/cms/ui'
import { gsap, useGSAP, scrubOnce, ScrollTrigger } from '@/lib/gsap'
import Style from './InfrastructureCapabilities.module.css'

export function InfrastructureCapabilities({ content }: { content: HomeSections['infrastructure'] }) {
  const sectionRef = useRef<HTMLElement>(null)
  const bannerRef = useRef<HTMLDivElement>(null)
  const deliveryRef = useRef<HTMLDivElement>(null)
  const asideRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = sectionRef.current
      const bannerEl = bannerRef.current
      const delivery = deliveryRef.current
      const aside = asideRef.current
      if (!root || !bannerEl || !delivery || !aside) return

      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        /* ---------- Banner ---------- */
        // Photo settles from a zoom and drifts slower than the page.
        gsap.fromTo(
          root.querySelector('[data-ic="photo"]'),
          { scale: 1.25, yPercent: -6 },
          {
            scale: 1,
            yPercent: 6,
            ease: 'none',
            scrollTrigger: scrubOnce({ trigger: bannerEl, start: 'top bottom', end: 'bottom top', scrub: 1 }),
          },
        )

        const intro = gsap.timeline({
          scrollTrigger: { trigger: bannerEl, start: 'top 65%', once: true },
        })
        intro
          .from(root.querySelectorAll('[data-ic="word"]'), {
            yPercent: 115,
            duration: 1.1,
            ease: 'loader',
            stagger: 0.07,
          })
          .from(
            root.querySelectorAll('[data-ic="fade"]'),
            { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 },
            '-=0.7',
          )
          .from(
            root.querySelectorAll('[data-ic="rule"]'),
            { scaleX: 0, duration: 0.9, ease: 'loader', stagger: 0.08 },
            '-=0.8',
          )
          .from(
            root.querySelectorAll('[data-ic="item"]'),
            { yPercent: 100, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08 },
            '<',
          )

        /* ---------- Integrated delivery ---------- */
        gsap.from(delivery.querySelectorAll('[data-ic="dword"]'), {
          yPercent: 115,
          duration: 1.1,
          ease: 'loader',
          stagger: 0.08,
          scrollTrigger: { trigger: delivery, start: 'top 75%', once: true },
        })

        delivery.querySelectorAll<HTMLElement>('[data-ic="card"]').forEach((card) => {
          gsap.fromTo(
            card,
            { y: 90, opacity: 0, clipPath: 'inset(0% 0% 100% 0%)' },
            {
              y: 0,
              opacity: 1,
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: scrubOnce({ trigger: card, start: 'top 98%', end: 'top 65%', scrub: 1 }),
            },
          )
        })
      })

      // Heading column holds still while the cards scroll past — desktop only.
      // Scoped to its own media query so the pin is created/reverted as the
      // viewport crosses the breakpoint; on mobile the text scrolls with the page.
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        ScrollTrigger.create({
          trigger: delivery,
          start: 'top top+=110',
          endTrigger: delivery,
          end: () => `bottom top+=${110 + aside.offsetHeight}`,
          pin: aside,
          pinSpacing: false,
          invalidateOnRefresh: true,
        })
      })
    },
    { scope: sectionRef },
  )

  return (
    <section data-section="infrastructure" ref={sectionRef} className={Style.section} aria-labelledby="infrastructure-title">
      {/* ---------- Banner ---------- */}
      <div ref={bannerRef} className={Style.banner}>
        <div className={Style.photo_wrap} aria-hidden="true">
          <Photo media={content.image} data-ic="photo" className={Style.photo} alt="" loading="lazy" />
        </div>

        <div className={Style.banner_inner}>
          <div className={Style.head}>
            <h2 id="infrastructure-title" className={Style.title}>
              {content.heading.split(/\s+/).map((word) => (
                <span key={word} className={Style.mask}>
                  <span data-ic="word" className={Style.word}>
                    {word}
                  </span>
                </span>
              ))}
            </h2>
            <p data-ic="fade" className={Style.tagline}>
              <Lines text={content.tagline} />
            </p>
          </div>

          <p data-ic="fade" className={Style.lead}>
            {content.text}
          </p>

          <ul className={Style.list}>
            {content.highlights.map((item) => (
              <li key={item} className={Style.list_item}>
                <span className={Style.list_mask}>
                  <span data-ic="item" className={Style.list_text}>
                    {item}
                  </span>
                </span>
                <span data-ic="rule" className={Style.rule} aria-hidden="true" />
              </li>
            ))}
          </ul>

          {content.cta_label && content.cta_link && (
            <CmsLink data-ic="fade" className={Style.button} to={content.cta_link}>
              {content.cta_label}
            </CmsLink>
          )}
        </div>
      </div>

      {/* ---------- Integrated delivery ---------- */}
      <div ref={deliveryRef} className={Style.delivery}>
        <div ref={asideRef} className={Style.aside}>
          <h3 className={Style.delivery_title}>
            {content.delivery_title.split(/\s+/).map((word) => (
              <span key={word} className={Style.mask}>
                <span data-ic="dword" className={Style.word}>
                  {word}
                </span>
              </span>
            ))}
          </h3>
          <p className={Style.delivery_text}>
            {content.delivery_text}
          </p>
        </div>

        <ol className={Style.cards}>
          {content.capabilities.map((item, i) => (
            <li key={item.name} data-ic="card" className={Style.card}>
              <div className={Style.card_top}>
                <h4 className={Style.card_title}>{item.name}</h4>
                <span className={Style.card_index}>{String(i + 1).padStart(2, '0')}</span>
              </div>
              <p className={Style.card_text}>{item.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
