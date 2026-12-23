import type { RefObject } from 'react'
import { gsap, useGSAP, ScrollTrigger } from '@/lib/gsap'

/**
 * Scroll animations driven by data attributes, so the markup stays as designed.
 *
 *  data-reveal="title"   headline rises out of a mask
 *  data-reveal="rise"    fades up; neighbours entering together are staggered
 *  data-reveal="image"   photo opens from the bottom while the image settles from a zoom
 *  data-reveal="wipe"    rule / line draws in from the left
 *  data-reveal="hero"    photo eases out of a zoom on load, then drifts with the scroll
 *  data-parallax="0.6"   drifts against the scroll (number = strength)
 *  data-count            "50+" / "4.9" counts up from 0 when it comes into view
 *
 * Everything is skipped for visitors who prefer reduced motion.
 */
export function useReveal(scope: RefObject<HTMLElement | null>, dependencies: unknown[] = []) {
  useGSAP(
    () => {
      const root = scope.current
      if (!root) return
      const all = <T extends Element = HTMLElement>(sel: string) => gsap.utils.toArray<T>(sel, root)

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        all('[data-reveal="title"]').forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: 35, autoAlpha: 0, clipPath: 'inset(0% 0% 100% 0%)' },
            {
              yPercent: 0,
              autoAlpha: 1,
              clipPath: 'inset(0% 0% -20% 0%)',
              duration: 1.2,
              ease: 'loader',
              clearProps: 'clipPath,transform',
              scrollTrigger: { trigger: el, start: 'top 90%', once: true },
            },
          )
        })

        const risers = all('[data-reveal="rise"]')
        if (risers.length) {
          // opacity, not visibility: a button further down can still be reached with Tab, which scrolls it in
          gsap.set(risers, { opacity: 0, y: 40 })
          ScrollTrigger.batch(risers, {
            start: 'top 92%',
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                opacity: 1,
                y: 0,
                duration: 0.9,
                ease: 'power3.out',
                stagger: 0.08,
                overwrite: true,
                clearProps: 'transform',
              }),
          })
        }

        all('[data-reveal="image"]').forEach((el) => {
          const img = el.querySelector('img')
          const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
          tl.fromTo(
            el,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'loader', clearProps: 'clipPath' },
          )
          if (img) tl.fromTo(img, { scale: 1.25 }, { scale: 1, duration: 1.6, ease: 'power3.out', clearProps: 'transform' }, 0)
        })

        all('[data-reveal="wipe"]').forEach((el) => {
          gsap.fromTo(
            el,
            { clipPath: 'inset(0% 100% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 1.4,
              ease: 'loader',
              clearProps: 'clipPath',
              scrollTrigger: { trigger: el, start: 'top 95%', once: true },
            },
          )
        })

        all('[data-reveal="hero"]').forEach((el) => {
          const img = el.querySelector('img')
          if (!img) return
          gsap.fromTo(img, { scale: 1.18 }, { scale: 1, duration: 2.2, ease: 'power3.out' })
          gsap.to(el, {
            yPercent: 18,
            ease: 'none',
            scrollTrigger: { trigger: el.parentElement ?? el, start: 'top top', end: 'bottom top', scrub: true },
          })
        })

        all('[data-parallax]').forEach((el) => {
          const strength = Number(el.dataset.parallax) || 0.5
          gsap.fromTo(
            el,
            { y: 80 * strength },
            {
              y: -80 * strength,
              ease: 'none',
              scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
            },
          )
        })

        all('[data-count]').forEach((el) => {
          /* The real value ("50+") is kept on the element the first time. While counting, the text
             is rewritten ("0+", "1+"…), so a re-run (React dev double-run, ScrollTrigger refresh,
             hot reload) used to read the half-counted text and count to 0. */
          const original = (el.dataset.countValue ??= el.textContent ?? '')
          const match = original.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/)
          if (!match) return
          const [, before, number, after] = match
          const decimals = number.includes('.') ? number.split('.')[1].length : 0
          const counter = { value: 0 }
          gsap.to(counter, {
            value: Number(number),
            duration: 1.6,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 92%', once: true },
            onUpdate: () => {
              el.textContent = `${before}${counter.value.toFixed(decimals)}${after}`
            },
            onComplete: () => {
              el.textContent = `${before}${number}${after}`
            },
          })
        })
      })
    },
    { scope, dependencies, revertOnUpdate: true },
  )
}
