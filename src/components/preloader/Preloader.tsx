import { useEffect, useRef, useState } from 'react'
import type Lenis from 'lenis'
import { appConfig } from '@/config/app.config'
import { gsap } from '@/lib/gsap'
import { useLenis } from '@/providers/SmoothScrollContext'
import { markPreloaderDone } from '@/lib/preloader'
import { Icon } from '@/components/icon'
import './Preloader.css'

const { storageKey, background, fillDuration, exitDuration } = appConfig.preloader

export function Preloader() {
  const lenis = useLenis()
  const lenisRef = useRef<Lenis | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(
    () => appConfig.preloader.enabled && sessionStorage.getItem(storageKey) !== 'true',
  )

  useEffect(() => {
    lenisRef.current = lenis
    if (visible) lenis?.stop()
  }, [lenis, visible])

  // Skipped (already played this session) or finished: let page intros run
  useEffect(() => {
    if (!visible) markPreloaderDone()
  }, [visible])

  useEffect(() => {
    if (!visible || !containerRef.current) return

    const logo = containerRef.current.querySelector<HTMLElement>('.preloader__logo')

    const timeline = gsap.timeline({
      onComplete: () => {
        sessionStorage.setItem(storageKey, 'true')
        if (!containerRef.current) return
        gsap.to(containerRef.current, {
          yPercent: -101,
          duration: exitDuration,
          ease: 'loader',
          // start page intros as the curtain lifts, not after it's gone
          onStart: markPreloaderDone,
          onComplete: () => {
            setVisible(false)
            lenisRef.current?.start()
          },
        })
      },
    })

    timeline
      .fromTo(
        logo,
        { yPercent: 110 },
        { yPercent: 0, duration: 0.9, ease: 'loader' },
        0,
      )
      .to(barRef.current, { scaleX: 1, duration: fillDuration, ease: 'power2.inOut' }, 0)

    return () => {
      timeline.kill()
    }
  }, [visible])

  if (!visible) return null

  return (
    <div
      ref={containerRef}
      className="preloader"
      aria-hidden="true"
      style={{ background }}
    >
      <div className="preloader__content">
        <div className="preloader__mask">
          <div className="preloader__logo">
            <Icon color="#ffffff" />
          </div>
        </div>
        <div className="preloader__track">
          <span ref={barRef} className="preloader__bar" />
        </div>
      </div>
    </div>
  )
}
