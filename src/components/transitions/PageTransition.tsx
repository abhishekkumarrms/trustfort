import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useMatches, useOutlet } from 'react-router'
import { animatePageEnter, animatePageLeave } from '@/animations/pageTransition'
import { playSectionsIn, prepareSectionsIn, scrollSectionsIn, sectionsOut } from '@/animations/sectionMotion'
import { motionFor } from '@/config/transitions.config'
import { onPreloaderDone } from '@/lib/preloader'
import { setPageTransitionState } from '@/lib/pageTransitionState'
import type { RouteHandle } from '@/router/types'
import { useLenis } from '@/providers/SmoothScrollContext'
import { gsap, ScrollTrigger } from '@/lib/gsap'
import './PageTransition.css'

interface Snapshot {
  pathname: string
  node: ReactNode
  hideFooterCta: boolean
  /** goes up with every arrival, so coming straight back to a page starts it afresh */
  visit: number
}

/**
 * Route transitions. Which animation runs, and how each section moves, is set per page in
 * src/config/transitions.config.ts. The destination page picks the page preset; the page
 * being left plays its own section exits.
 */
export function PageTransition() {
  const location = useLocation()
  const outlet = useOutlet()
  const matches = useMatches()
  const hideFooterCta = matches.some((m) => (m.handle as RouteHandle | undefined)?.hideFooterCta === true)
  const lenis = useLenis()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const latest = useRef<Omit<Snapshot, 'visit'>>({ pathname: location.pathname, node: outlet, hideFooterCta })
  const [displayed, setDisplayed] = useState<Snapshot>(() => ({
    pathname: location.pathname,
    node: outlet,
    hideFooterCta,
    visit: 0,
  }))
  const enteredPath = useRef<string | null>(null)
  /** becomes true at the first route change; until then we're on the page the site was opened on */
  const navigated = useRef(false)
  /** section animations + triggers belonging to the page on screen */
  const sectionCtx = useRef<gsap.Context | null>(null)
  /** the exit that is playing, if any */
  const leaving = useRef<gsap.core.Timeline | null>(null)

  useLayoutEffect(() => {
    latest.current = { pathname: location.pathname, node: outlet, hideFooterCta }
  })

  // The footer follows the page on screen, so it never changes under the page that is leaving
  useLayoutEffect(() => {
    setPageTransitionState({ hideFooterCta: displayed.hideFooterCta })
  }, [displayed.hideFooterCta])

  /* ---------- Leave: the current page's sections exit, then the page preset covers it ---------- */
  useEffect(() => {
    if (location.pathname === displayed.pathname && !leaving.current) return

    navigated.current = true
    const page = wrapperRef.current
    const veil = veilRef.current
    const swap = () => {
      // hide the footer until the new page has landed, so it never shows behind it
      setPageTransitionState({ phase: 'entering' })
      lenis?.scrollTo(0, { immediate: true, force: true })
      leaving.current = null
      enteredPath.current = null
      setDisplayed((before) => ({ ...latest.current, visit: before.visit + 1 }))
    }

    lenis?.stop()
    // no page to leave, or Back was pressed while this one was leaving: bring it in again
    if (!page || !veil || location.pathname === displayed.pathname) {
      swap()
      return
    }

    // stop pending reveals of the old page so they don't fight the exit
    sectionCtx.current?.kill()
    sectionCtx.current = null
    setPageTransitionState({ phase: 'leaving' })

    const exits = sectionsOut(page, motionFor(displayed.pathname))
    const tl = gsap
      .timeline({ onComplete: swap })
      .add(exits, 0)
      .add(animatePageLeave(motionFor(location.pathname).preset, { page, veil }), exits.duration() > 0 ? 0.15 : 0)

    leaving.current = tl

    return () => {
      tl.kill()
    }
  }, [location.pathname, displayed.pathname, lenis])

  /* ---------- Enter: page preset brings it in, its sections follow ---------- */
  useLayoutEffect(() => {
    const page = wrapperRef.current
    const veil = veilRef.current
    if (!page || !veil || enteredPath.current === displayed.pathname) return

    const firstLoad = !navigated.current
    enteredPath.current = displayed.pathname

    const motion = motionFor(displayed.pathname)
    const ctx = gsap.context(() => {}, page)
    sectionCtx.current = ctx

    if (firstLoad) {
      const { onArrival, onScroll } = prepareSectionsIn(page, motion, 'viewport')
      ctx.add(() => scrollSectionsIn(onScroll))
      const stopWaiting = onPreloaderDone(() => ctx.add(() => playSectionsIn(onArrival, 0.25)))
      return () => {
        stopWaiting()
        ctx.kill()
        // allow the effect to run again (React StrictMode mounts twice in development)
        enteredPath.current = null
      }
    }

    const { onArrival, onScroll } = prepareSectionsIn(page, motion, 'page-top')
    animatePageEnter(motion.preset, { page, veil }, () => {
      // Triggers were measured while the page was still moving; measure again now it's in place
      setPageTransitionState({ phase: 'idle' })
      ScrollTrigger.refresh()
      ctx.add(() => scrollSectionsIn(onScroll))
      lenis?.start()
    })
    ctx.add(() => playSectionsIn(onArrival, motion.preset === 'rise' || motion.preset === 'classic' ? 0.55 : 0.35))
  }, [displayed.pathname, displayed.visit, lenis])

  return (
    <>
      <div key={displayed.visit} ref={wrapperRef} className="page-transition">
        {displayed.node}
      </div>
      <div ref={veilRef} className="page-transition__veil" aria-hidden="true" />
    </>
  )
}
