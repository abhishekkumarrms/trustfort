import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { gsap, useGSAP } from '@/lib/gsap'
import { onPreloaderDone } from '@/lib/preloader'
import banner from '@/assets/hero/banner.jpg'
import { SectionContainer } from '@/components/section_container/SectionContainer'
import Style from './Hero.module.css'

// Respect the browser's data-saver setting: skip the video, keep the poster image
const saveData =
  typeof navigator !== 'undefined' &&
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const mediaInnerRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoReady, setVideoReady] = useState(false)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const isMobile = useMediaQuery('(max-width: 768px)')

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
    if (!video || reduceMotion) return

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
  }, [reduceMotion])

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
            style={{ backgroundImage: `url(${banner})` }}
          >
            {!saveData && (
              <video
                ref={videoRef}
                className={videoReady ? `${Style.hero__video} ${Style.is_ready}` : Style.hero__video}
                autoPlay={!reduceMotion}
                muted
                loop
                playsInline
                disablePictureInPicture
                poster="/video/hero-poster.jpg"
                // lighter on phones: only fetch metadata up front
                preload={isMobile ? 'metadata' : 'auto'}
                // fade in only once frames are actually moving, never on a frozen first frame
                onPlaying={() => setVideoReady(true)}
              >
                {/* Run `npm run encode:hero` to create these. Phones get the 720p files. */}
                <source media="(max-width: 768px)" src="/video/hero-720.webm" type="video/webm" />
                <source media="(max-width: 768px)" src="/video/hero-720.mp4" type="video/mp4" />
                <source src="/video/hero-1080.webm" type="video/webm" />
                <source src="/video/hero-1080.mp4" type="video/mp4" />
              </video>
            )}
            <div className={Style.hero__overlay} />
          </div>
        </div>
      </div>

      <div className={Style.hero__layer}>
        <HeroCopy />
      </div>
    </SectionContainer>
  )
}

/** The hero's text. `decorative` = the dark duplicate (hidden from screen readers and tabbing). */
function HeroCopy({ decorative = false }: { decorative?: boolean }) {
  const Title = decorative ? 'p' : 'h1'
  const tab = decorative ? -1 : undefined
  return (
    <>
      <div className={Style.hero__content} data-px="content">
        <Title className={Style.hero__title} data-px="title">
          <span className={Style.hero__line} data-px="line1">
            <span className={Style.hero__line_inner} data-hero="line">
              Make an impact.
            </span>
          </span>
          <span className={Style.hero__line} data-px="line2">
            <span className={Style.hero__line_inner} data-hero="line">
              Make it count.
            </span>
          </span>
        </Title>

        <div className={Style.hero__rest}>
          <p className={Style.hero__text} data-hero="fade">
            TrustFort plans, produces and delivers high-impact events, exhibitions and physical brand
            solutions—bringing every moving part under one accountable team.
          </p>

          <div className={Style.hero__actions} data-hero="fade">
            <Link to="/contact" className={Style.btn} tabIndex={tab}>
              {/* the label rolls up on hover: a second copy slides in from below */}
              <span className={Style.btn__roll}>
                <span className={Style.btn__label}>Start a project</span>
                <span className={Style.btn__label} aria-hidden="true">
                  Start a project
                </span>
              </span>
            </Link>
            <Link to="/works" className={Style.link} tabIndex={tab}>
              Explore our projects
            </Link>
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
