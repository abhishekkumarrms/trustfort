import { useEffect, useRef } from 'react'
import { ensure, useContentState } from '@/cms/store'
import type { LinkItem } from '@/cms/types'
import { gsap, useGSAP } from '@/lib/gsap'
// free-licence photos from Pexels (https://www.pexels.com/license/): 40242209, 7254419 and 17056964
import servicesPhoto from '@/assets/menu/services.jpg'
import infrastructurePhoto from '@/assets/menu/infrastructure.jpg'
import contactPhoto from '@/assets/menu/contact.jpg'

interface Shot {
  /** shown under the page's name */
  note: string
  /** the client's own stage footage, or a still photo */
  kind: 'video' | 'image'
  /** image shots only */
  src?: string
  /** image shots only: which part of the photo stays in view when it is cropped to the panel */
  pos?: string
  /** how the camera frames it: zoom, and where it pushes in from (percent of the frame) */
  scale: number
  origin: string
}

/* One shot per page: stage footage or a still photo. */
const stage: Shot = { note: '', kind: 'video', scale: 1.05, origin: '50% 55%' }
const shots: Record<string, Shot> = {
  '/about': { ...stage, note: 'Who we are' },
  '/services': { note: 'What we do', kind: 'image', src: servicesPhoto, pos: '50% 78%', scale: 1.04, origin: '50% 40%' },
  '/works': { note: 'What we’ve made', kind: 'video', scale: 1.9, origin: '76% 58%' },
  '/infrastructure': { note: 'How we build it', kind: 'image', src: infrastructurePhoto, pos: '50% 55%', scale: 1.04, origin: '55% 55%' },
  '/clients': { note: 'Who we work with', kind: 'video', scale: 1.5, origin: '50% 96%' },
  '/contact': { note: 'Start a conversation', kind: 'image', src: contactPhoto, scale: 1.04, origin: '50% 50%' },
}

/* The hero footage, until the homepage's own has loaded. */
const bundled = [
  { url: '/video/hero-720.webm', mime: 'video/webm' },
  { url: '/video/hero-720.mp4', mime: 'video/mp4' },
]

interface MenuPreviewProps {
  /** which menu item's shot to show */
  item: LinkItem
  /** the menu is open: the footage plays only while it is */
  open: boolean
}

export function MenuPreview({ item, open }: MenuPreviewProps) {
  const shot = shots[item.url] ?? stage
  // the same footage as the homepage hero; nothing is downloaded until the menu is opened
  const home = useContentState('homepage')
  const film = home?.status === 'ready' ? home.data.sections.hero?.video : null
  const light = film?.sources?.filter((s) => s.profile === 'mobile')
  const sources = light?.length ? light : (film?.sources ?? bundled)
  const footage = sources.map((s) => s.url).join(' ')
  useEffect(() => {
    if (open) void ensure('homepage')
  }, [open])

  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const flashRef = useRef<HTMLSpanElement>(null)
  const shown = useRef<string | null>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      const video = videoRef.current
      const image = imageRef.current
      const flash = flashRef.current
      if (!root || !video || !image || !flash) return

      if (!open) {
        video.pause()
        shown.current = null
        return
      }

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const first = shown.current === null
      shown.current = item.url
      const frame = { scale: shot.scale, transformOrigin: shot.origin }
      const caps = root.querySelectorAll('[data-cap]')
      const isImage = shot.kind === 'image'
      const target = isImage ? image : video

      // warm the browser cache so a hover never waits on a photo
      if (first) Object.values(shots).forEach((s) => s.src && Object.assign(new Image(), { src: s.src }))

      // puts the right layer on screen for this shot
      const showShot = () => {
        if (isImage && shot.src) {
          if (image.getAttribute('src') !== shot.src) image.src = shot.src
          gsap.set(image, { autoAlpha: 1, objectPosition: shot.pos ?? '50% 50%', ...frame })
          gsap.set(video, { autoAlpha: 0 })
          video.pause()
        } else {
          gsap.set(image, { autoAlpha: 0 })
          gsap.set(video, { autoAlpha: 1, ...frame })
          if (video.preload !== 'auto') video.preload = 'auto'
          if (!reduced) video.play().catch(() => {})
        }
      }
      gsap.killTweensOf([video, image, flash, caps])

      if (reduced) {
        showShot()
        gsap.set(flash, { opacity: 0 })
        gsap.set(caps, { yPercent: 0 })
        return
      }

      const timeline = gsap.timeline()
      if (first) {
        // the first shot flares in as the menu opens
        showShot()
        timeline
          .fromTo(flash, { opacity: 0.9 }, { opacity: 0, duration: 0.8, ease: 'power2.out' }, 0.55)
          .fromTo(target, { scale: shot.scale * 1.18 }, { scale: shot.scale, duration: 0.9, ease: 'power4.out' }, 0.55)
      } else {
        // an instant cut: white flash, a punch-in and a burst of brightness that settles
        showShot()
        timeline
          .fromTo(flash, { opacity: 0.85 }, { opacity: 0, duration: 0.4, ease: 'power2.out' }, 0)
          .fromTo(
            target,
            { scale: shot.scale * 1.3, filter: 'brightness(2.4) saturate(1.8) contrast(1.15)' },
            { scale: shot.scale, filter: 'brightness(0.9) saturate(1.2) contrast(1.08)', duration: 0.5, ease: 'power4.out', clearProps: 'filter' },
            0,
          )
      }
      // each shot keeps pushing in slowly, like a camera move
      timeline.fromTo(
        target,
        { scale: shot.scale },
        { scale: shot.scale * 1.12, duration: 6, ease: 'sine.out' },
        first ? 1.45 : 0.5,
      )
      gsap.fromTo(
        caps,
        { yPercent: 110 },
        { yPercent: 0, duration: 0.6, ease: 'loader', stagger: 0.06, delay: first ? 0.95 : 0.12 },
      )
    },
    { scope: rootRef, dependencies: [item.url, open, footage] },
  )

  return (
    <div ref={rootRef} className="menu-preview" aria-hidden="true">
      <video
        key={footage}
        ref={videoRef}
        className="menu-preview__video"
        muted
        loop
        playsInline
        disablePictureInPicture
        preload="none"
        poster={film?.poster ?? (open ? '/video/hero-poster.jpg' : undefined)}
        tabIndex={-1}
        // hidden (poster shows through) until frames are actually moving
        onPlaying={(e) => e.currentTarget.setAttribute('data-ready', '')}
      >
        {sources.map((s) => (
          <source key={s.url} src={s.url} type={s.mime} />
        ))}
      </video>
      <img ref={imageRef} className="menu-preview__video menu-preview__image" alt="" decoding="async" />
      <span className="menu-preview__grade" />
      <span className="menu-preview__scan" />
      <span className="menu-preview__sweep" />
      <span ref={flashRef} className="menu-preview__flash" />

      <div className="menu-preview__caption">
        <span className="menu-preview__clip">
          <span data-cap className="menu-preview__name">
            {item.label}
          </span>
        </span>
        <span className="menu-preview__clip">
          <span data-cap className="menu-preview__note">
            {shot.note}
          </span>
        </span>
      </div>
    </div>
  )
}
