import { useEffect, useState, type ReactNode } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { appConfig } from '@/config/app.config'
import { gsap, ScrollTrigger } from '@/lib/gsap'
import { SmoothScrollContext } from './SmoothScrollContext'

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null)

  useEffect(() => {
    const instance = new Lenis({ lerp: appConfig.smoothScroll.lerp })
    const tick = (time: number) => instance.raf(time * 1000)

    instance.on('scroll', () => ScrollTrigger.update())
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    setLenis(instance)

    /* Keep every ScrollTrigger (pins, snaps, scrubs) in step with the real layout.
       Content can change height after the first measurement (web fonts swapping in, images,
       sections settling), which left pins and snap points a few pixels off. Re-measure
       whenever the page's height changes, and once more after the fonts have loaded. */
    let refreshTimer = 0
    let lastHeight = document.documentElement.scrollHeight
    const scheduleRefresh = () => {
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        instance.resize()
        ScrollTrigger.refresh()
      }, 150)
    }
    const resizeObserver = new ResizeObserver(() => {
      // pins add/remove spacing themselves; only react to real content changes
      const height = document.documentElement.scrollHeight
      if (Math.abs(height - lastHeight) < 1) return
      lastHeight = height
      scheduleRefresh()
    })
    const root = document.getElementById('root')
    if (root) resizeObserver.observe(root)
    document.fonts?.ready.then(scheduleRefresh)

    return () => {
      window.clearTimeout(refreshTimer)
      resizeObserver.disconnect()
      gsap.ticker.remove(tick)
      instance.destroy()
    }
  }, [])

  return <SmoothScrollContext value={lenis}>{children}</SmoothScrollContext>
}
