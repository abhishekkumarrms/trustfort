import { useId, useRef } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { SectionContainer } from '@/components/section_container/SectionContainer'
import Style from './Partners.module.css'
import type { CursorVariant } from '@/components/brand_cursor'
import { partners as defaultPartners } from './Partners.data'

export type Partner = {
  id: string
  name: string
  details?: string[]
  /** Optional logo URL. If omitted, a file named `<id>.(svg|png|webp|jpg)` in src/assets/partners/ is used. */
  logo?: string
  /** Hover cursor design for this brand. Cycles through the designs when omitted. */
  cursor?: CursorVariant
  /** Brand colour used by the hover cursor (defaults to TrustFort red). */
  accent?: string
  /** Text colour on top of `accent` (defaults to white). */
  ink?: string
  /** Logo box in design px [width, height] (1440px canvas). */
  size?: [number, number]
}

export type PartnersProps = {
  /** Partner list. Falls back to the list in Partners.data.ts when omitted. */
  partners?: Partner[]
  /** Small label above the heading. */
  eyebrow?: string
  heading?: string
  className?: string
  /** Optional label beside the heading (e.g. "And many more"). Hidden by default. */
  moreLabel?: string | null
}

/* ---------- Logo lookup ----------
   Drop files into src/assets/partners/ named after the partner id, e.g.
   vivo.svg, flipkart.png. Missing files are fine (the name is shown instead). */
const logoModules = import.meta.glob<string>('@/assets/partners/*.{svg,png,webp,jpg,jpeg,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
})

const logoById: Record<string, string> = {}
for (const [path, url] of Object.entries(logoModules)) {
  const file = path.split('/').pop() ?? ''
  logoById[file.replace(/\.[^.]+$/, '')] = url
}

/** Each row repeats its set at least this many times so it never runs out while scrolling. */
const MIN_COPIES = 3
/** Short lists (e.g. one sector on the Clients page) repeat more, so a row is always wider than the screen. */
const MIN_LOGOS_PER_ROW = 18
const copiesFor = (perRow: number) => Math.max(MIN_COPIES, Math.ceil(MIN_LOGOS_PER_ROW / Math.max(1, perRow)))
/** Logos are drawn this much larger than their design `size`, so they hold their own on the page. */
const LOGO_SCALE = 1.2

type Row = (Partner & { details: string[] })[]

function MarqueeRow({ items, rowIndex, copies }: { items: Row; rowIndex: number; copies: number }) {
  return (
    // outer: velocity skew; inner track: scroll-driven x
    <div className={Style.row} data-m="row">
      <div
        className={Style.track}
        data-m="track"
        data-dir={rowIndex % 2 === 0 ? 'left' : 'right'}
      >
        {Array.from({ length: copies }, (_, copy) =>
          items.map((partner) => {
            const logo = partner.logo ?? logoById[partner.id]
            return (
              <div key={`${copy}-${partner.id}`} className={Style.item__trigger}>
                <div className={Style.item} data-partner-id={partner.id}>
                  {/* inner wrapper: the entrance animation lives here, so it never fights the marquee */}
                  <span className={Style.item__inner} data-m="item">
                    {logo ? (
                      <img
                        className={Style.item__logo}
                        src={logo}
                        alt=""
                        draggable={false}
                        style={
                          partner.size
                            ? {
                                width: `calc(${partner.size[0]} * ${LOGO_SCALE} * var(--s))`,
                                height: `calc(${partner.size[1]} * ${LOGO_SCALE} * var(--s))`,
                              }
                            : undefined
                        }
                      />
                    ) : (
                      <span className={Style.item__name}>{partner.name}</span>
                    )}
                  </span>
                </div>
              </div>
            )
          }),
        )}
      </div>
    </div>
  )
}

export function Partners({
  partners = defaultPartners,
  eyebrow = '',
  heading = 'Our Clients',
  className,
  moreLabel = null,
}: PartnersProps) {
  const headingId = useId()
  const sectionRef = useRef<HTMLElement>(null)

  // Drop entries without a name; tidy up details (trim, remove empty strings)
  const all: Row = (partners ?? [])
    .filter((p) => p && p.name?.trim())
    .map((p) => ({
      ...p,
      details: (p.details ?? []).map((d) => d?.trim()).filter(Boolean) as string[],
    }))

  // Two rows, each with its own half of the list (no logo appears in both rows),
  // moving in alternating directions (one row if the list is short)
  const ROWS = all.length > 6 ? 2 : 1
  const perRow = Math.ceil(all.length / ROWS)
  const rows: Row[] = Array.from({ length: ROWS }, (_, r) => all.slice(r * perRow, (r + 1) * perRow))
  const copies = copiesFor(perRow)

  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return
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
        const DRIFT = 70 // px/s the rows move on their own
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
          hoverTarget = 0.25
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
    { scope: sectionRef },
  )

  // Nothing to show: omit the whole section
  if (all.length === 0) return null

  return (
    <SectionContainer data-section="partners"
      ref={sectionRef}
      className={`${Style.partners}${className ? ` ${className}` : ''}`}
      aria-labelledby={headingId}
    >
      <header className={Style.sr_only}>
        <div>
          {eyebrow && (
            <p className={Style.mask}>
              <span className={Style.eyebrow} data-m="reveal">
                {eyebrow}
              </span>
            </p>
          )}
          <h2 className={Style.mask} id={headingId}>
            <span className={Style.heading} data-m="reveal">
              {heading}
            </span>
          </h2>
        </div>
        {moreLabel && (
          <p className={Style.mask}>
            <span className={Style.more} data-m="reveal">
              <span className={Style.more__plus} aria-hidden="true">
                +
              </span>
              {moreLabel}
            </span>
          </p>
        )}
      </header>

      {/* readable list for screen readers; the moving rows are decorative copies */}
      <ul className={Style.sr_only}>
        {all.map((p) => (
          <li key={p.id}>{p.name}</li>
        ))}
      </ul>

      <div className={Style.marquee} data-m="marquee" aria-hidden="true">
        {rows.map((items, i) => (
          <MarqueeRow
            items={items}
            rowIndex={i}
            copies={copies}
            key={i}
          />
        ))}
      </div>
    </SectionContainer>
  )
}
