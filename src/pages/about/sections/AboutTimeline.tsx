import { useRef } from 'react'
import { createPortal } from 'react-dom'
import type { IntroContent } from '@/cms/types'
import { lines } from '@/cms/ui'
import { gsap, useGSAP } from '@/lib/gsap'
// the TrustFort lettering
import wordmarkSvg from '@/assets/figma/87081.svg?raw'
import Style from './AboutTimeline.module.css'

/* inline so its letters can animate one by one and its colour can change (fill follows CSS color) */
const WORDMARK = wordmarkSvg.replace(/fill="black"/g, 'fill="currentColor"')

/* Frames made by `npm run encode:scrub -- <video>` (image sequence + frames.json). */
const BASE = '/video/about-timeline'
const frameUrl = (i: number) => `${BASE}/f_${String(i + 1).padStart(4, '0')}.webp`

/** How much scrolling the whole video takes, in screen heights. */
const SCROLL_SCREENS = 3
/** Phones and data-saver connections keep the still picture: no frames are downloaded, and the pin is short. */
const LIGHT_SCREENS = 0.5
const isLight = () =>
  window.matchMedia('(max-width: 768px)').matches ||
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
/** How quickly the picture catches up with the scroll each frame (lower = silkier, more lag). */
const EASE = 0.12
/** The lettering's slow push-in while the footage plays ends at this scale. */
const PUSH = 1.06
/** Space between the next section's top edge and the bottom of the lettering riding on it (px). */
const EDGE_GAP = 24
/** How far the photo cards below overlap the hero's bottom (design px at 1440, desktop only;
 *  keep in step with --about-overlap in About.module.css). The lettering stops above them. */
const CARD_OVERLAP = 260
const edgeGap = () =>
  EDGE_GAP + (window.innerWidth >= 1024 ? CARD_OVERLAP * Math.min(1, window.innerWidth / 1440) : 0)

/**
 * About-page hero: a scroll-linked video. The hero is pinned full screen and the footage follows
 * the scroll forwards and backwards like scrubbing a timeline, with the white TrustFort lettering
 * over it.
 *
 * When the pin releases, the hero scrolls away with a parallax (its picture moves up more slowly
 * than the page and dims). The white lettering stays in the middle of the screen until the next
 * section's top edge reaches it, then sticks to that edge and scrolls away with it.
 *
 * Why a canvas and frames instead of a <video>: setting video.currentTime has to decode from the
 * nearest keyframe on every seek, which drops frames while scrolling (it felt choppy). Drawing
 * frames that are already decoded is instant, and blending the two frames either side of the
 * scroll position makes the motion continuous between frames.
 */
export function AboutTimeline({ content }: { content: IntroContent }) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const section = sectionRef.current
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!section || !canvas || !ctx) return
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const light = isLight()
        let cancelled = false
        let frames: (HTMLImageElement | null)[] = []
        let count = 0
        let target = 0 // frame position the scroll asks for (fractional)
        let shown = -1 // frame position currently drawn (eased towards target)

        /* ---------- Canvas size: match the screen, sharp on retina (capped at 2x) ---------- */
        const resize = () => {
          const dpr = Math.min(window.devicePixelRatio || 1, 2)
          canvas.width = Math.round(section.clientWidth * dpr)
          canvas.height = Math.round(section.clientHeight * dpr)
          shown = -1 // force a redraw
        }
        resize()
        window.addEventListener('resize', resize)

        /* ---------- Drawing: object-fit: cover, blending the two nearest frames ---------- */
        const nearestLoaded = (i: number) => {
          for (let d = 0; d < count; d++) {
            if (frames[i - d]) return frames[i - d]
            if (frames[i + d]) return frames[i + d]
          }
          return null
        }
        const drawImage = (img: HTMLImageElement, alpha: number) => {
          const cw = canvas.width
          const ch = canvas.height
          const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight)
          const w = img.naturalWidth * scale
          const h = img.naturalHeight * scale
          ctx.globalAlpha = alpha
          ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h)
        }
        const draw = (pos: number) => {
          const i = Math.floor(pos)
          const frac = pos - i
          const a = frames[i] ?? nearestLoaded(i)
          if (!a) return
          drawImage(a, 1)
          const b = frames[i + 1]
          if (b && frac > 0.01) drawImage(b, frac)
          ctx.globalAlpha = 1
        }

        const tick = () => {
          if (!count) return
          const next = shown < 0 ? target : shown + (target - shown) * EASE
          if (Math.abs(next - shown) < 0.002) return // settled: nothing to redraw
          shown = Math.abs(target - next) < 0.002 ? target : next
          draw(shown)
        }
        gsap.ticker.add(tick)

        /* ---------- Loading: coarse pass first (every 16th frame, then every 8th), then fill the gaps ----------
           so scrubbing works almost straight away and gets smoother as the rest arrives. The gaps, most of the
           download, wait for the first scroll: a visitor who leaves from the top never pays for them. */
        let scrolled: () => void = () => {}
        const firstScroll = new Promise<void>((done) => (scrolled = done))
        window.addEventListener('scroll', scrolled, { once: true, passive: true })
        if (window.scrollY > 0) scrolled()
        if (!light) fetch(`${BASE}/frames.json`)
          .then((r) => r.json() as Promise<{ count: number }>)
          .then(({ count: n }) => {
            if (cancelled) return
            count = n
            frames = new Array(n).fill(null)
            const order: number[] = []
            for (const step of [16, 8, 4, 2, 1]) {
              for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i)
            }
            const coarse = Math.ceil(n / 8)
            let next = 0
            let filling = false
            const loadOne = (): Promise<void> | undefined => {
              if (cancelled || next >= order.length) return
              if (next === coarse && !filling) return firstScroll.then(() => {
                filling = true
                return loadOne()
              })
              const i = order[next++]
              const img = new Image()
              img.decoding = 'async'
              img.src = frameUrl(i)
              return img
                .decode()
                .then(() => {
                  if (cancelled) return
                  frames[i] = img
                  if (i === 0 || Math.abs(i - target) < 16) shown = -1 // redraw if it's near what's on screen
                })
                .catch(() => {})
                .then(loadOne)
            }
            for (let k = 0; k < 6; k++) loadOne() // 6 requests in flight
          })
          .catch(() => {})

        /* ---------- Scroll: pin the hero, map scroll → frame, animate the lettering ---------- */
        const logo = logoRef.current!
        const copyBlock = section.querySelector<HTMLElement>('[data-tl="copy"]')!
        const edgeCopy = section.querySelector<HTMLElement>('[data-tl="edge-logo"]')!
        /* The lettering and the copy under it are centred as one group: the lettering rides up by
           half the copy's height (plus the gap), and the copy sits right below it. */
        let lift = 0
        const layout = () => {
          const gap = Math.max(20, Math.min(window.innerWidth, 1440) * (32 / 1440))
          const logoH = logo.offsetHeight * PUSH
          lift = (copyBlock.offsetHeight + gap) / 2
          logo.style.top = `calc(50% - ${lift}px)`
          copyBlock.style.top = `calc(50% - ${lift}px + ${logoH / 2 + gap}px)`
          edgeCopy.style.bottom = `${edgeGap()}px`
        }
        layout()
        const layoutTimer = window.setTimeout(layout, 600) // again once the web font has settled
        document.fonts?.ready.then(layout)
        window.addEventListener('resize', layout)
        // the letters, left to right, so they rise in reading order
        const pieces = [...logo.querySelectorAll<SVGPathElement>('path')].sort((a, b) => a.getBBox().x - b.getBBox().x)

        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${window.innerHeight * (light ? LIGHT_SCREENS : SCROLL_SCREENS)}`,
            pin: true,
            // the page's <main> is a flex column, where GSAP turns pin spacing off by default;
            // without it the next sections scroll over the pinned video
            pinSpacing: true,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              target = self.progress * Math.max(0, count - 1)
            },
          },
        })

        // the letters rise in once on load (time-based, left to right). y is in the lettering's own
        // SVG units (it is 49 tall); yPercent: 0 clears any percent offset GSAP may read back
        gsap.fromTo(
          pieces,
          { y: 22, yPercent: 0, opacity: 0 },
          { y: 0, yPercent: 0, opacity: 1, duration: 1.1, stagger: { amount: 0.35 }, ease: 'power3.out', delay: 0.3 },
        )

        // the intro copy at the bottom left follows the lettering in
        gsap.from(section.querySelectorAll('[data-tl="line"]'), {
          yPercent: 115,
          duration: 1.1,
          ease: 'loader',
          stagger: 0.1,
          delay: 0.9,
        })
        gsap.from(section.querySelectorAll('[data-tl="fade"]'), {
          y: 20,
          autoAlpha: 0,
          duration: 0.9,
          ease: 'power3.out',
          delay: 1.25,
        })

        // on scroll: settles from a slight zoom, then a slow push-in while the footage plays
        tl.fromTo(logo, { scale: 1.12 }, { scale: 1, duration: 0.28, ease: 'power2.out' }, 0)
          .to(logo, { scale: PUSH, duration: 0.72, ease: 'none' }, 0.28)
          .set({}, {}, 1) // timeline spans exactly 0 → 1 of the pinned scroll

        /* ---------- Exit, after the pin releases ---------- */
        const stage = section.querySelector<HTMLElement>('[data-tl="stage"]')!
        const dim = section.querySelector<HTMLElement>('[data-tl="dim"]')!
        const copy = section.querySelector<HTMLElement>('[data-tl="copy"]')!
        const pinEnd = () => tl.scrollTrigger?.end ?? 0
        // the next section's top reaches the top of the screen when the hero has fully gone
        const exitEnd = () => pinEnd() + section.offsetHeight

        // picture: moves up at about half the page's speed and dims (clipped to the hero)
        const parallax = gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: { trigger: section, start: pinEnd, end: exitEnd, scrub: true, invalidateOnRefresh: true },
          })
          .fromTo(stage, { yPercent: 0 }, { yPercent: 50 }, 0)
          .fromTo(dim, { opacity: 0 }, { opacity: 0.65 }, 0)
          // the copy clears out early, before the lettering comes down to the hero's bottom edge
          .fromTo(copy, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.12 }, 0)

        /* Lettering: fixed in the middle of the screen (the browser holds it still) until the
           next section's top edge (= the hero's bottom edge) comes up to just below it (EDGE_GAP). Then it
           sticks to that edge: a copy of it sits on the hero's bottom edge, and the two swap at
           the moment of contact, so from then on the browser scrolls the lettering up with the
           edge (no per-frame movement in JavaScript, and it stays glued even if the layout
           shifts). Contact is checked from where things actually are on screen, every frame. */
        let stuck = false
        const watchEdge = () => {
          const fixedBottom = window.innerHeight / 2 - lift + (logo.offsetHeight * PUSH) / 2
          const edge = section.getBoundingClientRect().bottom
          const touch = edge <= fixedBottom + edgeGap()
          if (touch === stuck) return
          stuck = touch
          gsap.set(logo, { autoAlpha: touch ? 0 : 1 })
          gsap.set(edgeCopy, { autoAlpha: touch ? 1 : 0 })
        }
        gsap.ticker.add(watchEdge)

        return () => {
          cancelled = true
          window.removeEventListener('scroll', scrolled)
          gsap.ticker.remove(tick)
          window.removeEventListener('resize', resize)
          window.removeEventListener('resize', layout)
          window.clearTimeout(layoutTimer)
          logo.style.top = ''
          tl.kill()
          parallax.kill()
          gsap.ticker.remove(watchEdge)
        }
      })

      return () => mm.revert()
    },
    { scope: sectionRef },
  )

  return (
    <section ref={sectionRef} className={Style.timeline} data-section="hero" aria-label="TrustFort">
      {/* the picture: clipped to the hero, moves as one for the parallax exit */}
      <div className={Style.clip}>
        <div className={Style.stage} data-tl="stage">
          {/* first frame as a background, so there is a picture before the canvas has drawn */}
          <div className={Style.poster} style={{ backgroundImage: `url(${BASE}/poster.webp)` }} aria-hidden="true" />
          <canvas ref={canvasRef} className={Style.canvas} aria-hidden="true" />
          {/* darkens the footage a little behind the logo so it reads on bright frames */}
          <div className={Style.shade} data-tl="shade" aria-hidden="true" />
          {/* intro copy, bottom left, clear of the centred lettering */}
          <div className={Style.copy} data-tl="copy">
            <h1 className={Style.copy_title}>
              {lines(content.heading).map((line) => (
                <span key={line} className={Style.copy_mask}>
                  <span data-tl="line" className={Style.copy_line}>
                    {line}
                  </span>
                </span>
              ))}
            </h1>
            <p className={Style.copy_text} data-tl="fade">
              {content.text}
            </p>
          </div>
          {/* dims the hero as the next section comes up */}
          <div className={Style.dim} data-tl="dim" aria-hidden="true" />
        </div>
      </div>
      {/* copy of the lettering sitting on the hero's bottom edge: shown once the lettering
          reaches the next section's top edge, so it rides up with it */}
      <div
        className={`${Style.logo} ${Style.edge_logo}`}
        style={{ bottom: EDGE_GAP }}
        data-tl="edge-logo"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: WORDMARK }}
      />
      {/* the lettering: fixed to the screen (rendered at the end of <body>), see the exit above */}
      {createPortal(
        <div
          ref={logoRef}
          className={Style.logo}
          role="img"
          aria-label="TrustFort"
          dangerouslySetInnerHTML={{ __html: WORDMARK }}
        />,
        document.body,
      )}
    </section>
  )
}
