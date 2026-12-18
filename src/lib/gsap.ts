import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { appConfig } from '@/config/app.config'

gsap.registerPlugin(CustomEase, ScrollTrigger, useGSAP)

Object.entries(appConfig.easings).forEach(([name, data]) => {
  CustomEase.create(name, data)
})

type ScrubOnceVars = Omit<ScrollTrigger.Vars, 'scrub'> & { scrub?: boolean | number }

/**
 * Forward-only scrub.
 * Works like ScrollTrigger's `scrub` while scrolling DOWN, but scrolling back UP never
 * rewinds the animation: it stays where it got to. A page loaded part-way down starts
 * with everything above already finished.
 *
 *   scrollTrigger: scrubOnce({ trigger, start, end, scrub: 1 })
 *
 * `scrub: true` follows the scroll exactly; a number is the catch-up lag in seconds.
 */
export function scrubOnce(vars: ScrubOnceVars): ScrollTrigger.Vars {
  const { scrub = true, onUpdate, onRefresh, ...rest } = vars
  const lag = typeof scrub === 'number' ? scrub : 0
  let reached = 0 // furthest progress so far

  const seek = (self: ScrollTrigger, smooth: boolean) => {
    const anim = self.animation
    if (!anim) return
    if (self.progress > reached) reached = self.progress
    if (smooth && lag) gsap.to(anim, { progress: reached, duration: lag, ease: 'power3', overwrite: true })
    else anim.progress(reached)
  }

  return {
    ...rest,
    // nothing plays on its own: progress only ever moves forward with the scroll
    toggleActions: 'none none none none',
    onUpdate: (self) => {
      if (self.progress > reached) seek(self, true)
      onUpdate?.(self)
    },
    onRefresh: (self) => {
      self.animation?.pause()
      seek(self, false) // re-apply after a resize / invalidate
      onRefresh?.(self)
    },
  }
}

export { gsap, ScrollTrigger, useGSAP }
