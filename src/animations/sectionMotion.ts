import type { PageMotion, SectionMotion, SectionPreset } from '@/config/transitions.config'
import { transitionsConfig } from '@/config/transitions.config'
import { gsap, ScrollTrigger } from '@/lib/gsap'

interface Section {
  el: HTMLElement
  motion: SectionMotion
}

/**
 * Hidden state a section animates IN from.
 * Opacity, not visibility: its links and buttons can still be reached with Tab, which scrolls it in.
 */
const FROM: Record<SectionPreset, gsap.TweenVars> = {
  fade: { opacity: 0 },
  rise: { opacity: 0, y: 90 },
  'clip-up': { clipPath: 'inset(100% 0% 0% 0%)' },
  'clip-down': { clipPath: 'inset(0% 0% 100% 0%)' },
  scale: { opacity: 0, scale: 0.9 },
  'slide-left': { opacity: 0, x: 140 },
  'slide-right': { opacity: 0, x: -140 },
  blur: { opacity: 0, filter: 'blur(18px)' },
}

/** State a section animates OUT to. */
const OUT: Record<SectionPreset, gsap.TweenVars> = {
  fade: { autoAlpha: 0 },
  rise: { autoAlpha: 0, y: -70 },
  'clip-up': { clipPath: 'inset(0% 0% 100% 0%)' },
  'clip-down': { clipPath: 'inset(100% 0% 0% 0%)' },
  scale: { autoAlpha: 0, scale: 0.94 },
  'slide-left': { autoAlpha: 0, x: -140 },
  'slide-right': { autoAlpha: 0, x: 140 },
  blur: { autoAlpha: 0, filter: 'blur(18px)' },
}

const RESTING: Record<string, gsap.TweenValue> = {
  opacity: 1,
  x: 0,
  y: 0,
  scale: 1,
  filter: 'blur(0px)',
  clipPath: 'inset(0% 0% 0% 0%)',
}

const CLEAR = 'opacity,visibility,transform,filter,clipPath'

const restingFor = (preset: SectionPreset) =>
  Object.fromEntries(Object.keys(FROM[preset]).map((key) => [key, RESTING[key]])) as gsap.TweenVars

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function collect(root: HTMLElement, page: PageMotion): Section[] {
  const config = page.sections ?? {}
  return gsap.utils
    .toArray<HTMLElement>('[data-section]', root)
    .map((el) => ({ el, motion: config[el.dataset.section ?? ''] }))
    .filter((s): s is Section => Boolean(s.motion))
}

/**
 * Put every section with an "in" animation into its hidden state, and split them into
 * the ones on screen when the page lands (top of the page) and the ones further down.
 */
export function prepareSectionsIn(root: HTMLElement, page: PageMotion, measure: 'page-top' | 'viewport' = 'page-top') {
  const sections = reducedMotion() ? [] : collect(root, page).filter((s) => s.motion.in)
  // 'page-top': the page is about to arrive scrolled to the top; 'viewport': it is already on screen (first load)
  const offset = measure === 'page-top' ? root.getBoundingClientRect().top : 0
  const fold = window.innerHeight
  const onArrival: Section[] = []
  const onScroll: Section[] = []

  sections.forEach((s) => {
    const r = s.el.getBoundingClientRect()
    const top = r.top - offset
    const bottom = r.bottom - offset
    ;(top < fold && bottom > 0 ? onArrival : onScroll).push(s)
    gsap.set(s.el, FROM[s.motion.in!])
  })

  return { onArrival, onScroll }
}

/** Sections already on screen: play in, one after another, starting at `startAt` seconds. */
export function playSectionsIn(sections: Section[], startAt = 0) {
  const { inDuration, stagger } = transitionsConfig.section
  sections.forEach(({ el, motion }, i) => {
    gsap.to(el, {
      ...restingFor(motion.in!),
      duration: motion.duration ?? inDuration,
      delay: startAt + i * stagger + (motion.delay ?? 0),
      ease: 'loader',
      clearProps: CLEAR,
    })
  })
}

/** Sections further down: play in when scrolled to. */
export function scrollSectionsIn(sections: Section[]) {
  const { inDuration, scrollStart } = transitionsConfig.section
  sections.forEach(({ el, motion }) => {
    gsap.to(el, {
      ...restingFor(motion.in!),
      duration: motion.duration ?? inDuration,
      delay: motion.delay ?? 0,
      ease: 'loader',
      clearProps: CLEAR,
      scrollTrigger: { trigger: el, start: scrollStart, once: true },
    })
  })
  ScrollTrigger.refresh()
}

/** Sections on screen right now: play out. Returns a timeline (empty if none). */
export function sectionsOut(root: HTMLElement, page: PageMotion) {
  const tl = gsap.timeline()
  if (reducedMotion()) return tl

  const { outDuration, stagger } = transitionsConfig.section
  const fold = window.innerHeight
  collect(root, page)
    .filter(({ el, motion }) => {
      if (!motion.out) return false
      const r = el.getBoundingClientRect()
      return r.bottom > 0 && r.top < fold
    })
    .forEach(({ el, motion }, i) => {
      tl.to(
        el,
        { ...OUT[motion.out!], duration: motion.duration ? Math.min(motion.duration, outDuration) : outDuration, ease: 'power2.in' },
        i * (stagger * 0.6) + (motion.delay ?? 0) * 0.5,
      )
    })

  return tl
}
