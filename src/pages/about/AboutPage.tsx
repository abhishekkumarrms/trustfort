import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { useContent } from '@/cms/store'
import { AboutOpening } from './sections/AboutOpening'
import { AboutStory } from './sections/AboutStory'
import { AboutTimeline } from './sections/AboutTimeline'
import { AboutBento } from './sections/AboutBento'
import { StartConversation } from '@/pages/home/components/StartConversation'

/* Figma: web-design › Desktop - 56 */
export function AboutPage() {
  const ref = useRef<HTMLElement>(null)
  const { sections: s } = useContent('pages/about')
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      {/* hero: scroll-linked festival footage with the logo animating over it */}
      {s.opening && <AboutTimeline content={s.opening} />}
      {s.photos && <AboutOpening cards={s.photos.cards} />}
      {s.story && <AboutStory content={s.story} />}
      {s.highlights && <AboutBento content={s.highlights} />}
      {/* ends exactly like the home page: "One partner" block + "Let's Start a Conversation" */}
      <StartConversation partner={s.partner} />
    </main>
  )
}
