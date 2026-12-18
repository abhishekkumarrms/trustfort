import { useRef } from 'react'
import { gsap, useGSAP, ScrollTrigger } from '@/lib/gsap'
import Style from './MarqueeBand.module.css'

const items = [
  'Pre-press',
  'Large-format printing',
  'CNC & laser cutting',
  'Fabrication',
  'Finishing',
  'Kitting',
  'Dispatch',
  'Installation',
]

function Group({ hidden }: { hidden?: boolean }) {
  return (
    <ul className={Style.group} aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item} className={Style.item}>
          {item}
        </li>
      ))}
    </ul>
  )
}

/** A band of the production stages that keeps moving, and speeds up with the scroll. */
export function MarqueeBand() {
  const ref = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const root = ref.current
      const track = root?.querySelector<HTMLElement>('[data-mq="track"]')
      if (!root || !track) return
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const loop = gsap.to(track, { xPercent: -50, duration: 48, ease: 'none', repeat: -1 })
        ScrollTrigger.create({
          trigger: root,
          start: 'top bottom',
          end: 'bottom top',
          onToggle: (self) => (self.isActive ? loop.resume() : loop.pause()),
          onUpdate: (self) => {
            // the faster you scroll, the faster the band runs; it settles back to cruising speed
            gsap.to(loop, {
              timeScale: 1 + Math.min(Math.abs(self.getVelocity()) / 250, 10),
              duration: 0.25,
              overwrite: true,
              onComplete: () => {
                gsap.to(loop, { timeScale: 1, duration: 1.2, ease: 'power2.out' })
              },
            })
          },
        })
      })

      return () => mm.revert()
    },
    { scope: ref },
  )

  return (
    <section ref={ref} className={Style.band} aria-label="Production stages">
      <div data-mq="track" className={Style.track}>
        <Group />
        <Group hidden />
      </div>
    </section>
  )
}
