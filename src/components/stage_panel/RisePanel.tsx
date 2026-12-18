import { useRef, type ComponentPropsWithoutRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import Style from './RisePanel.module.css'

export type RisePanelProps = ComponentPropsWithoutRef<'div'> & {
  /** Side inset at the start, e.g. '5%' (the panel widens to full-bleed as it lands). */
  inset?: string
  /** Top corner radius at the start. */
  radius?: string
  /** ScrollTrigger start/end for the rise. Defaults: from entering the viewport to reaching the top. */
  start?: string
  end?: string
}

/**
 * A panel that slides up over the previous section: it starts inset with rounded
 * top corners and widens to full-bleed as it reaches the top of the screen.
 *
 * Pair it with `useRecedeBehind` on the previous section so that one holds still
 * and sinks back while this panel covers it. Reduced-motion users get a plain panel.
 */
export function RisePanel({
  inset = '5%',
  radius = '3rem',
  start = 'top bottom',
  end = 'top top',
  className,
  children,
  ...rest
}: RisePanelProps) {
  const ref = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el) return
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          el,
          { clipPath: `inset(0% ${inset} 0% ${inset} round ${radius} ${radius} 0rem 0rem)` },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0rem 0rem 0rem 0rem)',
            ease: 'none',
            scrollTrigger: { trigger: el, start, end, scrub: true },
          },
        )
      })
      return () => mm.revert()
    },
    { scope: ref, dependencies: [inset, radius, start, end] },
  )

  return (
    <div ref={ref} className={className ? `${Style.panel} ${className}` : Style.panel} {...rest}>
      {children}
    </div>
  )
}
