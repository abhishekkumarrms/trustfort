import { useEffect, useRef, useState } from 'react'
import { lookFilter, lookTint, overlayOpacity } from '@/cms/hero-look'
import type { HeroContent } from '@/cms/types'
import { CmsLink, lines, srcSet } from '@/cms/ui'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { gsap, useGSAP } from '@/lib/gsap'
import { onPreloaderDone } from '@/lib/preloader'
import { SectionContainer } from '@/components/section_container/SectionContainer'
import Style from './Hero.module.css'

// Respect the browser's data-saver setting: skip the video, keep the poster image
const saveData =
  typeof navigator !== 'undefined' &&
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

export function Hero({ content }: { content: HeroContent }) {
  const ref = useRef<HTMLElement>(null)
  const mediaInnerRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = useState('')
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const isMobile = useMediaQuery('(max-width: 768px)')

  const poster = (isMobile && content.mobile_poster) || content.poster
  const film = (isMobile && content.mobile_video) || content.video
  // phones get the lighter files
  const files = film?.sources ?? []
  const own = files.filter((s) => s.profile === (isMobile ? 'mobile' : 'desktop'))
  const sources = own.length ? own : files
  const source = sources.map((s) => s.url).join(' ')
  const playVideo = !saveData && !reduceMotion && sources.length > 0

  const position = `${content.position_x}% ${content.position_y}%`
  const tint = lookTint(content)

  /* ---------- Intro + scroll animation ---------- */
  useGSAP(
    () => {
      const mm = gsap.matchMedia()

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Entrance: built paused, plays once the preloader starts lifting
        const tl = gsap.timeline({ paused: true, delay: 0.25, defaults: { ease: 'loader' } })
        tl.from(mediaInnerRef.current, { scale: 1.15, duration: 2.4, ease: 'power3.out' }, 0)
          .from('[data-hero="line"]', { yPercent: 115, duration: 1.1, stagger: 0.12 }, 0.2)
          // yPercent (not y) so it never fights the scroll parallax, which uses y
          .from('[data-hero="fade"]', { yPercent: 40, autoAlpha: 0, duration: 0.9, stagger: 0.12 }, 0.7)

        /* Scroll: parallax.
           The footage moves down relative to the page, so it travels at roughly 60% of the
           scroll speed while the text above it moves normally with the page. The gap this opens at the top of the hero is always above the viewport,
           and the overflow at the bottom is hidden by the section. */
        const section = ref.current!

        gsap
          .timeline({
            defaults: { duration: 1, ease: 'none' },
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true,
            },
          })
          // footage lags behind the page: 40% of the hero's height over the full scroll.
          // The text has no scroll effect of its own; it simply scrolls with the page.
          .to(zoomRef.current, { yPercent: 40 }, 0)

        const stopWaiting = onPreloaderDone(() => tl.play())
        return stopWaiting
      })

      return () => mm.revert()
    },
    { scope: ref },
  )

  /* ---------- Video playback ---------- */
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.playbackRate = content.playback_rate

    const tryPlay = () => {
      video.play()?.catch(() => {
        // Autoplay blocked; the poster image stays visible
      })
    }

    tryPlay()

    const observer = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? tryPlay() : video.pause()),
      { threshold: 0.25 },
    )
    observer.observe(video)

    const handleVisibility = () =>
      document.visibilityState === 'visible' ? tryPlay() : video.pause()
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [playVideo, source, content.playback_rate])

  /* ---------- Pause the looping scroll cue while the hero is off screen ---------- */
  useEffect(() => {
    const section = ref.current
    if (!section) return
    const observer = new IntersectionObserver(([entry]) => {
      section.toggleAttribute('data-offscreen', !entry.isIntersecting)
    })
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  return (
    <SectionContainer data-section="hero" ref={ref} className={Style.hero}>
      {/* Media layer; inner handles the intro zoom */}
      <div className={Style.hero__media} aria-hidden="true">
        {/* parallax wrapper: scroll movement lives here so it never fights the intro zoom */}
        <div className={Style.hero__media_zoom} ref={zoomRef}>
          <div
            className={Style.hero__media_inner}
            ref={mediaInnerRef}
          >
            {/* the look is applied here by the browser; the uploaded files are never changed */}
            <div className={Style.hero__look} style={{ filter: lookFilter(content) || undefined }}>
            {poster && (
              <img
                className={Style.hero__poster}
                src={poster.url}
                srcSet={srcSet(poster)}
                sizes="100vw"
                alt=""
                fetchPriority="high"
                style={{ objectPosition: position }}
              />
            )}
            {playVideo && (
              <video
                // a different file (phone or desktop) needs a fresh player
                key={source}
                ref={videoRef}
                className={videoReady === source ? `${Style.hero__video} ${Style.is_ready}` : Style.hero__video}
                autoPlay
                muted
                loop
                playsInline
                disablePictureInPicture
                tabIndex={-1}
                style={{ objectPosition: position }}
                // lighter on phones: only fetch metadata up front
                preload={isMobile ? 'metadata' : 'auto'}
                // fade in only once frames are actually moving, never on a frozen first frame
                onPlaying={() => setVideoReady(source)}
                // loading a file puts the speed back to normal
                onLoadedMetadata={(e) => (e.currentTarget.playbackRate = content.playback_rate)}
              >
                {sources.map((s) => (
                  <source key={s.url} src={s.url} type={s.mime} />
                ))}
              </video>
            )}
            </div>
            {tint && <div className={Style.hero__tint} style={{ background: tint }} />}
            <div className={Style.hero__overlay} style={{ opacity: overlayOpacity(content) }} />
          </div>
        </div>
      </div>

      <div className={Style.hero__layer}>
        <HeroCopy content={content} />
      </div>
    </SectionContainer>
  )
}

function HeroCopy({ content }: { content: HeroContent }) {
  return (
    <>
      <div className={Style.hero__content} data-px="content">
        <h1 className={Style.hero__title} data-px="title">
          {lines(content.heading).map((line) => (
            <span key={line} className={Style.hero__line}>
              <span className={Style.hero__line_inner} data-hero="line">
                {line}
              </span>
            </span>
          ))}
        </h1>

        <div className={Style.hero__rest}>
          {content.subheading && (
            <p className={Style.hero__text} data-hero="fade">
              {content.subheading}
            </p>
          )}

          <div className={Style.hero__actions} data-hero="fade">
            <CmsLink to={content.cta_link} className={Style.btn}>
              {/* the label rolls up on hover: a second copy slides in from below */}
              <span className={Style.btn__roll}>
                <span className={Style.btn__label}>{content.cta_label}</span>
                <span className={Style.btn__label} aria-hidden="true">
                  {content.cta_label}
                </span>
              </span>
            </CmsLink>
            {content.link_label && content.link_url && (
              <CmsLink to={content.link_url} className={Style.link}>
                {content.link_label}
              </CmsLink>
            )}
          </div>
        </div>
      </div>

      <div className={Style.hero__cue} aria-hidden="true">
        <span className={Style.hero__cue_inner} data-hero="fade">
          <span>Scroll</span>
          <i className={Style.hero__cue_line} />
        </span>
      </div>
    </>
  )
}
