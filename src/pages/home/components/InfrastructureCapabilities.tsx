import { useRef } from 'react'
import { Link } from 'react-router'
import { gsap, useGSAP, scrubOnce, ScrollTrigger } from '@/lib/gsap'
import banner from '@/assets/infrastructure/banner.jpg'
import Style from './InfrastructureCapabilities.module.css'

const heading = ['Infrastructure', '&', 'capabilities']

const highlights = [
  'Creative, pre-press and production detailing',
  'Large-format printing, CNC and laser cutting',
  'Fabrication, finishing and installation',
  'Packaging, kitting and multi-location dispatch',
]

const capabilities = [
  { title: 'Creative & Design', text: 'Concepts, artwork, spatial design and production specifications.' },
  { title: 'Printing & Fabrication', text: 'Graphics, signage, structures, sets and custom builds.' },
  { title: 'Technical Production', text: 'LED, sound, lighting, AV systems and live show control.' },
  { title: 'Event Operations', text: 'Registration, protocol, hospitality and on-ground management.' },
  { title: 'Logistics & Distribution', text: 'Procurement, kitting, transport, warehousing and dispatch.' },
  { title: 'Content & Documentation', text: 'Photography, films, social content and execution reporting.' },
]

export function InfrastructureCapabilities() {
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
          <img data-ic="photo" className={Style.photo} src={banner} alt="" />
        </div>

        <div className={Style.banner_inner}>
          <div className={Style.head}>
            <h2 id="infrastructure-title" className={Style.title}>
              {heading.map((word) => (
                <span key={word} className={Style.mask}>
                  <span data-ic="word" className={Style.word}>
                    {word}
                  </span>
                </span>
              ))}
            </h2>
            <p data-ic="fade" className={Style.tagline}>
              Built to execute,
              <br />
              not just conceptualise.
            </p>
          </div>

          <p data-ic="fade" className={Style.lead}>
            Integrated design, printing, fabrication, technical production, packaging, kitting and logistics help
            turn approved concepts into accurate real-world delivery.
          </p>

          <ul className={Style.list}>
            {highlights.map((item) => (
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

          <Link data-ic="fade" className={Style.button} to="/infrastructure">
            Explore capabilities
          </Link>
        </div>
      </div>

      {/* ---------- Integrated delivery ---------- */}
      <div ref={deliveryRef} className={Style.delivery}>
        <div ref={asideRef} className={Style.aside}>
          <h3 className={Style.delivery_title}>
            {['Integrated', 'delivery'].map((word) => (
              <span key={word} className={Style.mask}>
                <span data-ic="dword" className={Style.word}>
                  {word}
                </span>
              </span>
            ))}
          </h3>
          <p className={Style.delivery_text}>
            Planning, physical production, technical systems and operations work as one—so decisions are faster
            and quality stays under control.
          </p>
        </div>

        <ol className={Style.cards}>
          {capabilities.map((item, i) => (
            <li key={item.title} data-ic="card" className={Style.card}>
              <div className={Style.card_top}>
                <h4 className={Style.card_title}>{item.title}</h4>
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
