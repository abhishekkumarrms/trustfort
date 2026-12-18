import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { gsap, useGSAP } from '@/lib/gsap'
import type { FeedProject as Project } from '../works.feed'
import Style from './FeedProject.module.css'

/** Collage photos drift at slightly different speeds (yPercent over the collage's pass). */
const DRIFT = [-6, -16, -4, -12]

/**
 * One project in the Work feed (Figma "Desktop - 44"): meta, title and summary; a hero photo that
 * starts small and grows to full width as it scrolls up the screen (like Lume's "title-overlay"
 * cards), with the project name and category settling onto it at full size; the story; a four-photo
 * collage; then client and location.
 */
export function FeedProject({ project, first }: { project: Project; first: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)

  useGSAP(
    () => {
      const root = ref.current
      if (!root) return
      const hero = root.querySelector<HTMLElement>('[data-fp="hero"]')
      const heroImg = root.querySelector<HTMLElement>('[data-fp="hero-img"]')
      const labels = root.querySelectorAll<HTMLElement>('[data-fp="label"]')
      const collage = root.querySelector<HTMLElement>('[data-fp="collage"]')
      if (!hero || !heroImg) return

      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // small → full width while its top travels from the bottom of the screen to near the top.
        // The first project's photo is already on screen when the page opens, so it starts from
        // the top of the page instead: otherwise it would load nearly full size and barely move.
        const grow = {
          trigger: hero,
          start: first ? 0 : 'top bottom',
          end: 'top 12%',
          scrub: true,
          invalidateOnRefresh: true,
        }
        gsap.fromTo(hero, { scale: 0.6 }, { scale: 1, ease: 'power2.out', scrollTrigger: grow })
        // the photo inside eases out of a slight zoom at the same time, so it never looks stretched
        gsap.fromTo(heroImg, { scale: 1.25 }, { scale: 1, ease: 'power2.out', scrollTrigger: grow })
        // the name and category land on the photo once it is (nearly) full size
        gsap.fromTo(
          labels,
          { autoAlpha: 0, y: 12 },
          {
            autoAlpha: 1,
            y: 0,
            ease: 'none',
            scrollTrigger: { trigger: hero, start: 'top 30%', end: 'top 12%', scrub: true },
          },
        )

        if (collage) {
          collage.querySelectorAll<HTMLElement>('[data-fp="photo"]').forEach((photo, i) => {
            gsap.fromTo(
              photo,
              { yPercent: 0 },
              {
                yPercent: DRIFT[i] ?? -8,
                ease: 'none',
                scrollTrigger: { trigger: collage, start: 'top bottom', end: 'bottom top', scrub: true },
              },
            )
          })
        }
      })
      return () => mm.revert()
    },
    { scope: ref, dependencies: [first] },
  )

  const titleLines = project.title.split('\n')
  const heroLabel = titleLines.join(' ')

  return (
    <article ref={ref} className={first ? `${Style.project} ${Style.first}` : Style.project} aria-label={heroLabel}>
      <header className={Style.head}>
        <p className={Style.meta} data-reveal="rise">
          {project.meta}
        </p>
        <h2 className={Style.title} data-reveal="title">
          {titleLines.map((line, i) => (
            <span key={line} className={Style.title_line}>
              {line}
              {i < titleLines.length - 1 && ' '}
            </span>
          ))}
        </h2>
        <p className={Style.summary} data-reveal="rise">
          {project.summary}
        </p>
      </header>

      <div className={Style.hero_slot}>
        <figure className={Style.hero} data-fp="hero">
          <img
            className={Style.hero_img}
            data-fp="hero-img"
            src={project.hero.src}
            alt={project.hero.alt}
            style={project.heroFocus ? { objectPosition: project.heroFocus } : undefined}
            loading={first ? 'eager' : 'lazy'}
            decoding="async"
          />
          <figcaption className={Style.labels}>
            <span data-fp="label">{heroLabel}</span>
            <span className={Style.dot} data-fp="label" aria-hidden="true" />
            <span data-fp="label">{project.category}</span>
          </figcaption>
        </figure>
      </div>

      <div className={Style.info}>
        <p className={Style.meta} data-reveal="rise">
          {project.meta}
        </p>
        <div className={Style.story} data-reveal="rise">
          {project.story.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </div>

      <div className={Style.collage} data-fp="collage">
        {project.collage.map((photo, i) => (
          <div key={`${photo.src}-${i}`} className={`${Style.photo} ${Style[`photo_${i + 1}`]}`} data-fp="photo">
            <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" />
          </div>
        ))}
      </div>

      {(project.client || project.location) && (
        <footer className={Style.foot} data-reveal="rise">
          <span>{project.client}</span>
          <span>{project.location}</span>
        </footer>
      )}
    </article>
  )
}
