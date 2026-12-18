import type { RefObject } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'

export interface RecedeTargets {
  /** Background/media layer that shrinks into a rounded frame. Needs `overflow: hidden`. */
  media?: RefObject<HTMLElement | null>
  /** Black overlay (opacity 0 in CSS) that darkens as the next panel covers it. */
  shade?: RefObject<HTMLElement | null>
  /** Foreground content that lifts away and fades. */
  content?: RefObject<HTMLElement | null>
}

export interface RecedeOptions {
  /** Final scale of the media layer. */
  scale?: number
  /** Final corner radius of the media layer. */
  radius?: string
  /** Final darkness of the shade (0-1). */
  shadeOpacity?: number
}

/**
 * Holds a section still (pinned, without adding scroll space) while the next
 * section slides over it, and makes it sink back: media shrinks into a rounded
 * frame, a shade darkens it and the content lifts away.
 *
 * Use on the section BEFORE a <RisePanel>. Give that section `position: relative;
 * z-index: 0` so the panel can pass over it.
 */
export function useRecedeBehind(
  sectionRef: RefObject<HTMLElement | null>,
  { media, shade, content }: RecedeTargets,
  { scale = 0.86, radius = '2.5rem', shadeOpacity = 0.75 }: RecedeOptions = {},
) {
  useGSAP(
    () => {
      const section = sectionRef.current
      if (!section) return
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            pin: true,
            pinSpacing: false,
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        if (media?.current) tl.to(media.current, { scale, borderRadius: radius, duration: 1 }, 0)
        if (shade?.current) tl.to(shade.current, { opacity: shadeOpacity, duration: 1 }, 0)
        if (content?.current) {
          tl.to(
            content.current,
            { y: () => -window.innerHeight * 0.2, opacity: 0, duration: 0.55, ease: 'power1.in' },
            0,
          )
        }
      })
      return () => mm.revert()
    },
    { scope: sectionRef },
  )
}
