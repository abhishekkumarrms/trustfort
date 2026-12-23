import { useId, useRef, type CSSProperties } from 'react'
import type { Client } from '@/cms/types'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { SectionContainer } from '@/components/section_container/SectionContainer'
import Style from './Partners.module.css'

export type PartnersProps = {
  partners: Client[]
  heading: string
  showHeading?: boolean
  className?: string
  direction?: 'left' | 'right'
  /** px/s the rows move on their own */
  speed?: number
  /** space between logos, in design px */
  gap?: number
  /** 36 shows every logo at its design size; other values scale them all together */
  logoHeight?: number
  /** stop while hovered, rather than slow down */
  pauseOnHover?: boolean
  /** off: the logos stand still, each shown once */
  infinite?: boolean
}

/** Each row repeats its set at least this many times so it never runs out while scrolling. */
const MIN_COPIES = 3
/** Short lists (e.g. one sector on the Clients page) repeat more, so a row is always wider than the screen. */
const MIN_LOGOS_PER_ROW = 18
const copiesFor = (perRow: number) => Math.max(MIN_COPIES, Math.ceil(MIN_LOGOS_PER_ROW / Math.max(1, perRow)))
/** Logos are drawn this much larger than their design `size`, so they hold their own on the page. */
const LOGO_SCALE = 1.2

/** Logo height at which every logo has its design size. */
const BASE_HEIGHT = 36
const ROW_HEIGHT = 56

function MarqueeRow({ items, dir, copies, scale }: { items: Client[]; dir: 'left' | 'right'; copies: number; scale: number }) {
  const px = (n: number) => `calc(${Math.round(n * LOGO_SCALE * scale * 100) / 100} * var(--s))`
  return (
    // outer: velocity skew; inner track: scroll-driven x
    <div className={Style.row} data-m="row">
      <div className={Style.track} data-m="track" data-dir={dir}>
        {Array.from({ length: copies }, (_, copy) =>
          items.map((partner) => {
            const logo = partner.logo ? (
              <img
                className={Style.item__logo}
                src={partner.logo.url}
                alt=""
                draggable={false}
                style={partner.size ? { width: px(partner.size[0]), height: px(partner.size[1]) } : { height: px(BASE_HEIGHT / LOGO_SCALE) }}
              />
            ) : (
              <span className={Style.item__name}>{partner.name}</span>
            )
            return (
              <div key={`${copy}-${partner.id}`} className={Style.item} data-partner={partner.name}>
                {/* the moving copies are decorative; the list for screen readers and keyboards has the real links */}
                {partner.website ? (
                  <a className={Style.item__inner} href={partner.website} target="_blank" rel="noopener noreferrer" tabIndex={-1}>
                    {logo}
                  </a>
                ) : (
                  <span className={Style.item__inner}>{logo}</span>
                )}
              </div>
            )
          }),
        )}
      </div>
    </div>
  )
}

export function Partners({
  partners,
  heading,
  showHeading = false,
  className,
  direction = 'left',
  speed: drift = 70,
  gap = 72,
  logoHeight = BASE_HEIGHT,
  pauseOnHover = false,
  infinite = true,
}: PartnersProps) {
  const headingId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const still = !infinite || reduceMotion

  // each client once, however many times it was added
  const all = partners.filter((p, i) => partners.findIndex((q) => q.id === p.id) === i)

  // Two rows, each with its own half of the list (no logo appears in both rows),
  // moving in alternating directions (one row if the list is short)
  const ROWS = all.length > 6 && !still ? 2 : 1
  const perRow = Math.ceil(all.length / ROWS)
  const rows = Array.from({ length: ROWS }, (_, r) => all.slice(r * perRow, (r + 1) * perRow))
  const copies = still ? 1 : copiesFor(perRow)
  const scale = logoHeight / BASE_HEIGHT
  const tallest = Math.max(0, ...all.map((p) => (p.size?.[1] ?? 0) * LOGO_SCALE))

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section || still) return
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tracks = gsap.utils.toArray<HTMLElement>('[data-m="track"]', section)
        const rowEls = gsap.utils.toArray<HTMLElement>('[data-m="row"]', section)
        const marquee = section.querySelector<HTMLElement>('[data-m="marquee"]')

        // Each track holds `copies` identical sets; wrapping within one set is seamless.
        const oneSet = -100 / copies
        const wrap = gsap.utils.wrap(oneSet, 0)
        const lanes = tracks.map((track) => ({
          el: track,
          dir: track.dataset.dir === 'left' ? -1 : 1,
          x: 0, // in % of the track; rows already start at different clients
          width: track.offsetWidth || 1, // px, re-measured on refresh
          setX: gsap.quickSetter(track, 'xPercent') as (value: number) => void,
        }))
        const setSkews = rowEls.map((row) => gsap.quickSetter(row, 'skewX', 'deg') as (value: number) => void)
        const measure = () => lanes.forEach((lane) => (lane.width = lane.el.offsetWidth || 1))

        /* ---- Tuning ---- */
        const DRIFT = drift // px/s the rows move on their own
        const GEAR = 0.55 // share of scroll speed added to the rows (0.55 = 55%)
        const MAX_SPEED = 2600 // px/s cap so fast flicks stay readable
        const RESPONSE = 0.09 // how quickly the speed catches up (direction is always instant)
        const MAX_SKEW = 4 // deg lean at high speed

        let lastDir = 1 // direction of the most recent scroll: 1 down, -1 up
        let scrollVelocity = 0 // signed px/s from the page, fades when scrolling stops
        let speed = DRIFT // px/s magnitude the rows are moving (eased)
        let skew = 0 // eased lean, so it never jumps
        let hoverTarget = 1 // slows down while hovered
        let hover = 1

        // only runs while the section is on screen (added/removed by the trigger below)
        const tick = (_time: number, deltaMs: number) => {
          const dt = Math.min(deltaMs, 50) / 1000 // avoid jumps after a hidden tab
          // frame-rate independent easing (same feel at 60Hz and 120Hz)
          const ease = (rate: number) => 1 - Math.pow(1 - rate, dt * 60)

          scrollVelocity *= Math.pow(0.9, dt * 60)
          // Direction follows the scroll instantly (lastDir); only the SPEED eases,
          // so a reversal flips straight away while keeping its momentum.
          const targetSpeed = Math.min(MAX_SPEED, DRIFT + Math.abs(scrollVelocity) * GEAR)
          speed += (targetSpeed - speed) * ease(RESPONSE)
          hover += (hoverTarget - hover) * ease(0.08)
          const velocity = lastDir * speed

          lanes.forEach((lane) => {
            const dxPercent = ((lane.dir * velocity * hover * dt) / lane.width) * 100
            lane.x = wrap(lane.x + dxPercent)
            lane.setX(lane.x)
          })

          // lean with the extra speed beyond the idle drift (eased so it swings, not snaps)
          const skewTarget = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, (lastDir * (speed - DRIFT)) / 140)
          skew += (skewTarget - skew) * ease(0.15)
          setSkews.forEach((set, i) => set(i % 2 === 0 ? -skew : skew))
        }

        lanes.forEach((lane) => lane.setX(lane.x))

        const trigger = ScrollTrigger.create({
          trigger: section,
          start: 'top bottom',
          end: 'bottom top',
          onRefresh: measure,
          // stop the marquee completely once it leaves the viewport
          onToggle: (self) => {
            if (self.isActive) gsap.ticker.add(tick)
            else gsap.ticker.remove(tick)
          },
          onUpdate: (self) => {
            const v = self.getVelocity()
            scrollVelocity = v
            if (Math.abs(v) > 20) lastDir = v > 0 ? 1 : -1
          },
        })

        const slow = () => {
          hoverTarget = pauseOnHover ? 0 : 0.25
        }
        const resume = () => {
          hoverTarget = 1
        }
        marquee?.addEventListener('pointerenter', slow)
        marquee?.addEventListener('pointerleave', resume)

        // Depth: the rows spread apart a little as the section scrolls through
        const mid = (rowEls.length - 1) / 2
        rowEls.forEach((row, r) => {
          gsap.fromTo(
            row,
            { y: (r - mid) * -18 },
            {
              y: (r - mid) * 18,
              ease: 'none',
              scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
            },
          )
        })
        return () => {
          gsap.ticker.remove(tick)
          trigger.kill()
          marquee?.removeEventListener('pointerenter', slow)
          marquee?.removeEventListener('pointerleave', resume)
        }
      })

      return () => mm.revert()
    },
    { scope: sectionRef, dependencies: [still, drift, direction, pauseOnHover, copies], revertOnUpdate: true },
  )

  // Nothing to show: omit the whole section
  if (all.length === 0) return null

  return (
    <SectionContainer data-section="partners"
      ref={sectionRef}
      className={`${Style.partners}${className ? ` ${className}` : ''}`}
      aria-labelledby={headingId}
      style={{ '--logo-gap': gap, '--logo-row': Math.max(ROW_HEIGHT, tallest) * scale } as CSSProperties}
    >
      <h2 className={showHeading ? Style.heading : Style.sr_only} id={headingId}>
        {heading}
      </h2>

      {/* readable list for screen readers and keyboards; it appears when one of its links is focused */}
      <ul className={Style.names}>
        {all.map((p) => (
          <li key={p.id}>
            {p.website ? (
              <a href={p.website} target="_blank" rel="noopener noreferrer">
                {p.name}
              </a>
            ) : (
              p.name
            )}
          </li>
        ))}
      </ul>

      <div className={still ? `${Style.marquee} ${Style.still}` : Style.marquee} data-m="marquee" aria-hidden="true">
        {rows.map((items, i) => (
          <MarqueeRow key={i} items={items} dir={(i % 2 === 0) === (direction === 'left') ? 'left' : 'right'} copies={copies} scale={scale} />
        ))}
      </div>
    </SectionContainer>
  )
}
