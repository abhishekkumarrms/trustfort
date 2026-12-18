import { appConfig } from '@/config/app.config'
import type { PagePreset } from '@/config/transitions.config'
import { gsap } from '@/lib/gsap'

/** The page wrapper and the full-screen veil that sits between the old and new page. */
export interface TransitionTargets {
  page: HTMLElement
  veil: HTMLElement
}

const VEIL_COLOR: Record<PagePreset, string> = {
  rise: '#0b0b0b',
  curtain: 'var(--color-brand)',
  fade: 'var(--color-bg)',
  classic: 'transparent',
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Old page out. Returns a paused-free timeline; add the route swap to its end. */
export function animatePageLeave(preset: PagePreset, { page, veil }: TransitionTargets) {
  const tl = gsap.timeline()

  if (reducedMotion()) {
    return tl.to(page, { autoAlpha: 0, duration: 0.25 })
  }

  switch (preset) {
    case 'classic': {
      const { leave } = appConfig.transitions
      tl.to(page, {
        autoAlpha: 0,
        scale: leave.scale,
        rotate: leave.rotate,
        y: leave.y,
        duration: leave.duration,
        ease: leave.ease,
      })
      break
    }

    case 'fade':
      gsap.set(veil, { background: VEIL_COLOR.fade, clipPath: 'none', autoAlpha: 0 })
      tl.to(page, { autoAlpha: 0, y: -30, duration: 0.6, ease: 'power2.inOut' }).to(
        veil,
        { autoAlpha: 1, duration: 0.6, ease: 'power2.inOut' },
        0,
      )
      break

    case 'curtain':
    case 'rise':
    default:
      // A panel sweeps up from the bottom edge and covers the screen while the page lifts out from under it.
      gsap.set(veil, { background: VEIL_COLOR[preset], autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)' })
      tl.to(veil, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: 'loader' }, 0).to(
        page,
        { y: preset === 'rise' ? '-14vh' : '-8vh', duration: 0.85, ease: 'loader' },
        0,
      )
      break
  }

  return tl
}

/** New page in. Calls onComplete once it is in place and scrolling can resume. */
export function animatePageEnter(preset: PagePreset, { page, veil }: TransitionTargets, onComplete: () => void) {
  const finish = () => {
    gsap.set(veil, { autoAlpha: 0, clearProps: 'clipPath,background' })
    gsap.set(page, { clearProps: 'transform,opacity,visibility' })
    onComplete()
  }

  if (reducedMotion()) {
    return gsap.fromTo(
      page,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.3, onStart: () => gsap.set(veil, { autoAlpha: 0 }), onComplete: finish },
    )
  }

  const tl = gsap.timeline({ onComplete: finish })

  switch (preset) {
    case 'curtain':
      // The red curtain lifts off the top while the new page settles up into place.
      tl.fromTo(page, { y: '10vh', autoAlpha: 1 }, { y: 0, duration: 1.25, ease: 'loader' }, 0.1).fromTo(
        veil,
        { clipPath: 'inset(0% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.1, ease: 'loader' },
        0.1,
      )
      break

    case 'fade':
      tl.fromTo(
        page,
        { y: 40, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out' },
        0.05,
      ).to(veil, { autoAlpha: 0, duration: 0.6, ease: 'power2.out' }, 0.05)
      break

    case 'classic':
    case 'rise':
    default: {
      // The new page rises from below over the curtain.
      const { enter } = appConfig.transitions
      tl.fromTo(
        page,
        { y: '100vh', autoAlpha: 1, scale: 1, rotate: 0 },
        {
          y: 0,
          duration: enter.duration,
          ease: enter.ease,
          onStart: () => page.classList.add('is-entering'),
          onComplete: () => page.classList.remove('is-entering'),
        },
      )
      break
    }
  }

  return tl
}
