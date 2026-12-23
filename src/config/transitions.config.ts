/**
 * Page + section transitions — one place to control all route motion.
 *
 * PAGE PRESET — how you ARRIVE at a page (the destination decides both the old page's exit and its own entry):
 *   'rise'     the old page lifts away under a dark stage curtain, the new page rises up from below
 *   'curtain'  a brand-red curtain sweeps up over the old page, then lifts off the new one
 *   'fade'     a soft cross-fade through the page background
 *   'classic'  the original shrink-and-tilt exit (values in app.config.ts → transitions)
 *
 * SECTIONS — tag an element with data-section="name", then give it motion here:
 *   in        how it appears: when the page arrives if it's on screen, otherwise when it's scrolled to
 *   out       how it leaves when you navigate away (only sections on screen play it)
 *   delay     seconds added on top of the automatic stagger
 *   duration  seconds for this section's animation
 * Several elements may share a name (e.g. every block on Services is "service").
 *
 * Section presets: 'fade' | 'rise' | 'clip-up' | 'clip-down' | 'scale' | 'slide-left' | 'slide-right' | 'blur'
 * Leave a key out to skip that animation. Everything is reduced to a quick fade for prefers-reduced-motion.
 */

export type PagePreset = 'rise' | 'curtain' | 'fade' | 'classic'

export type SectionPreset =
  | 'fade'
  | 'rise'
  | 'clip-up'
  | 'clip-down'
  | 'scale'
  | 'slide-left'
  | 'slide-right'
  | 'blur'

export interface SectionMotion {
  in?: SectionPreset
  out?: SectionPreset
  delay?: number
  duration?: number
}

export interface PageMotion {
  preset?: PagePreset
  sections?: Record<string, SectionMotion>
}

export const transitionsConfig = {
  /** Used by any page not listed below. */
  defaultPreset: 'rise' as PagePreset,

  /** Fallback timings for sections (seconds). */
  section: {
    inDuration: 1.1,
    outDuration: 0.55,
    /** gap between sections that animate together */
    stagger: 0.1,
    /** where a scrolled-to section starts its "in" (ScrollTrigger start) */
    scrollStart: 'top 85%',
  },

  /** Keys are route paths; '/works' also covers '/works/:slug'. */
  pages: {
    '/': {
      preset: 'rise',
      // Home sections run their own intro animations, so only their exits are set here.
      sections: {
        hero: { out: 'rise' },
        about: { out: 'fade' },
        handover: { out: 'fade' },
        'featured-works': { out: 'fade' },
        'what-we-do': { out: 'fade' },
        infrastructure: { out: 'fade' },
        'start-conversation': { out: 'fade' },
      },
    },
    '/about': {
      preset: 'curtain',
      sections: {
        hero: { in: 'scale', out: 'rise', duration: 1.4 },
        // no entrances: the photo cards reveal on their own over an always-dark story section
        opening: { out: 'fade' },
        story: { out: 'fade' },
        bento: { in: 'fade', out: 'fade' },
        partner: { in: 'slide-left', out: 'fade' },
      },
    },
    '/works': {
      preset: 'rise',
      sections: {
        intro: { in: 'rise', out: 'rise' },
        feature: { in: 'fade', out: 'fade' },
        grid: { in: 'fade', out: 'fade' },
        closing: { in: 'rise', out: 'fade' },
      },
    },
    '/clients': {
      preset: 'rise',
      sections: {
        intro: { in: 'rise', out: 'rise' },
        partners: { out: 'fade' },
        closing: { in: 'rise', out: 'fade' },
      },
    },
    '/services': {
      preset: 'fade',
      sections: {
        intro: { in: 'rise', out: 'rise' },
        service: { in: 'rise', out: 'fade' },
        closing: { in: 'rise', out: 'fade' },
      },
    },
    '/infrastructure': {
      preset: 'rise',
      // every section runs its own scroll animation, so only the exits are set here
      sections: {
        hero: { out: 'rise' },
        capabilities: { out: 'fade' },
        handoffs: { out: 'fade' },
        runsheet: { out: 'fade' },
        proof: { out: 'fade' },
        cta: { out: 'fade' },
      },
    },
    '/articles': {
      preset: 'rise',
      sections: { intro: { in: 'rise', out: 'rise' } },
    },
    '/contact': {
      preset: 'curtain',
      // no section animations: the contact page content stays still
    },
  } satisfies Record<string, PageMotion>,
}

/** Motion for a pathname: exact match, then its first segment, then the default. */
export function motionFor(pathname: string): Required<Pick<PageMotion, 'preset'>> & PageMotion {
  const pages = transitionsConfig.pages as Record<string, PageMotion>
  const first = `/${pathname.split('/').filter(Boolean)[0] ?? ''}`
  const page = pages[pathname] ?? pages[first] ?? {}
  return { ...page, preset: page.preset ?? transitionsConfig.defaultPreset }
}
