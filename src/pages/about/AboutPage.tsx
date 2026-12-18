import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
import { AboutOpening } from './sections/AboutOpening'
import { AboutStory } from './sections/AboutStory'
import { AboutTimeline } from './sections/AboutTimeline'
import { AboutBento } from './sections/AboutBento'
import { StartConversation } from '@/pages/home/components/StartConversation'

/* Figma: web-design › Desktop - 56 */
export function AboutPage() {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      {/* hero: scroll-linked festival footage with the logo animating over it */}
      <AboutTimeline />
      <AboutOpening />
      <AboutStory />
      <AboutBento />
      {/* ends exactly like the home page: "One partner" block + "Let's Start a Conversation" */}
      <StartConversation />
    </main>
  )
}
