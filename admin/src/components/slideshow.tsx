'use client'
/**
 * The handover slideshow, shared by the website and the admin preview so both behave the same.
 * Keep src/cms/Slideshow.tsx and admin/src/components/slideshow.tsx identical; a test compares them.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

export interface Slide {
  src: string
  srcSet?: string
  alt: string
}

export interface SlideshowProps {
  slides: Slide[]
  label: string
  start: number
  /** How long each picture rests, not counting the transition. */
  duration: number
  transition: 'fade' | 'crossfade' | 'slide-left' | 'slide-right'
  transitionTime: number
  autoplay: boolean
  manual: boolean
  sizes?: string
}

const EASE = 'cubic-bezier(0.65, 0.01, 0.05, 0.99)'
const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', margin: 0 }
const control: CSSProperties = {
  display: 'grid', placeItems: 'center', width: 44, height: 44, padding: 0, border: 0, borderRadius: 2,
  background: 'rgba(11, 11, 11, 0.55)', color: '#fff', cursor: 'pointer',
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return reduced
}

/** Keyframes for the arriving and the leaving picture. `way` is 1 going forward, -1 going back. */
function frames(transition: SlideshowProps['transition'], way: number): [Keyframe[], Keyframe[]] {
  if (transition === 'fade')
    return [
      [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }],
      [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }],
    ]
  if (transition === 'crossfade') return [[{ opacity: 0 }, { opacity: 1 }], [{ opacity: 1 }, { opacity: 1 }]]
  const side = (transition === 'slide-left' ? 1 : -1) * way * 100
  return [
    [{ transform: `translateX(${side}%)` }, { transform: 'translateX(0)' }],
    [{ transform: 'translateX(0)' }, { transform: `translateX(${-side}%)` }],
  ]
}

export function Slideshow({ slides, label, start, duration, transition, transitionTime, autoplay, manual, sizes }: SlideshowProps) {
  const count = slides.length
  const root = useRef<HTMLDivElement>(null)
  const items = useRef<(HTMLElement | null)[]>([])
  const reduced = useReducedMotion()
  const [view, setView] = useState({ at: Math.min(Math.max(start, 0), Math.max(count - 1, 0)), from: null as number | null, way: 1 })
  const [paused, setPaused] = useState(false)
  const [seen, setSeen] = useState(false)
  const [held, setHeld] = useState(false)
  const at = Math.min(view.at, count - 1) // the list can get shorter while editing
  const playing = autoplay && !paused && !reduced && count > 1

  const go = useCallback(
    (step: number) => setView((v) => (count < 2 ? v : { at: (v.at + step + count) % count, from: v.at, way: step < 0 ? -1 : 1 })),
    [count],
  )

  /* The move itself. Only the two pictures involved are ever visible. */
  useLayoutEffect(() => {
    const { from, way } = view
    if (from === null || from === at) return
    const done = () => setView((v) => (v.at === view.at ? { ...v, from: null } : v))
    const [arriving, leaving] = [items.current[at], items.current[from]]
    if (reduced || !arriving?.animate || !leaving) {
      done()
      return
    }
    const timing: KeyframeAnimationOptions = { duration: transitionTime, easing: transition.startsWith('slide') ? EASE : 'ease-in-out', fill: 'both' }
    const [arrive, leave] = frames(transition, way)
    const moves = [arriving.animate(arrive, timing), leaving.animate(leave, timing)]
    let current = true
    Promise.all(moves.map((m) => m.finished)).then(() => current && done(), () => {})
    return () => {
      current = false
      moves.forEach((m) => m.cancel())
    }
  }, [view, at, transition, transitionTime, reduced])

  /* Runs only while the pictures are on screen. */
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.2 })
    if (root.current) observer.observe(root.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!playing || !seen || held || view.from !== null) return
    let timer = window.setTimeout(function advance() {
      const next = items.current[(at + 1) % count]?.querySelector('img')
      // wait for a slow picture, or a hidden tab, rather than show a blank
      if ((next && !next.complete) || document.hidden) timer = window.setTimeout(advance, 300)
      else go(1)
    }, duration)
    return () => clearTimeout(timer)
  }, [playing, seen, held, view.from, at, count, duration, go])

  /* Swipe. Vertical movement still scrolls the page. */
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const down = (e: PointerEvent) => {
    if (manual && e.pointerType !== 'mouse' && !(e.target as Element).closest('button')) swipe.current = { x: e.clientX, y: e.clientY }
  }
  const up = (e: PointerEvent) => {
    const from = swipe.current
    swipe.current = null
    if (!from) return
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y]
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
  }

  if (!count) return null
  const near = new Set([at, view.from, (at + 1) % count, (at - 1 + count) % count])

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      data-slide={at}
      data-playing={playing || undefined}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => (swipe.current = null)}
      onFocus={(e) => e.target.matches(':focus-visible') && setHeld(true)}
      onBlur={() => setHeld(false)}
      style={{ ...fill, overflow: 'hidden', background: transition === 'fade' ? '#0b0b0b' : undefined, touchAction: manual ? 'pan-y' : undefined }}
    >
      {slides.map((slide, i) => {
        const shown = i === at || i === view.from
        return (
          <figure
            key={i}
            ref={(el) => {
              items.current[i] = el
            }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={i !== at}
            style={{ ...fill, visibility: shown ? 'visible' : 'hidden', zIndex: i === at ? 1 : 0 }}
          >
            {near.has(i) && (
              <img src={slide.src} srcSet={slide.srcSet} sizes={sizes} alt={slide.alt} draggable={false} decoding="async" style={{ ...fill, maxWidth: 'none', objectFit: 'cover' }} />
            )}
          </figure>
        )
      })}
      <p aria-live={playing ? 'off' : 'polite'} style={{ position: 'absolute', width: 1, height: 1, margin: -1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
        {`${at + 1} of ${count}`}
      </p>
      {count > 1 && (manual || (autoplay && !reduced)) && (
        <div data-slideshow-controls style={{ position: 'absolute', right: 12, bottom: 12, zIndex: 2, display: 'flex', gap: 4 }}>
          {manual && <Control label="Previous photograph" path="M12 4 6 10l6 6" onClick={() => go(-1)} />}
          {autoplay && !reduced && (
            <Control label={paused ? 'Play slideshow' : 'Pause slideshow'} path={paused ? 'M7 4.5v11l9-5.5Z' : 'M7 5v10M13 5v10'} onClick={() => setPaused(!paused)} />
          )}
          {manual && <Control label="Next photograph" path="m8 4 6 6-6 6" onClick={() => go(1)} />}
        </div>
      )}
    </div>
  )
}

const Control = ({ label, path, onClick }: { label: string; path: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} style={control}>
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d={path} />
    </svg>
  </button>
)
