import type { ReactNode } from 'react'
import { useContent } from '@/cms/store'
import { Hero } from './components/Hero'
import { About } from './components/About'
import { ClientLogos } from './components/ClientLogos'
import { FeaturedWorks } from './components/FeaturedWorks'
import { WhatWeDo } from './components/WhatWeDo'
import { InfrastructureCapabilities } from './components/InfrastructureCapabilities'
import { StartConversation } from './components/StartConversation'
import { Handover } from './components/Handover'

/** The sections, their order and their text come from the admin panel (Pages → Homepage). */
export function HomePage() {
  const { order, sections: s } = useContent('homepage')
  const parts: Record<string, ReactNode> = {
    hero: s.hero && <Hero key="hero" content={s.hero} />,
    about: s.about && <About key="about" content={s.about} />,
    'client-logos': s['client-logos'] && <ClientLogos key="client-logos" content={s['client-logos']} />,
    'photo-carousel': s['photo-carousel'] && <Handover key="photo-carousel" content={s['photo-carousel']} />,
    'featured-works': s['featured-works'] && <FeaturedWorks key="featured-works" content={s['featured-works']} />,
    services: s.services && <WhatWeDo key="services" content={s.services} />,
    infrastructure: s.infrastructure && <InfrastructureCapabilities key="infrastructure" content={s.infrastructure} />,
  }

  return (
    <main className="page" style={{ overflowX: 'hidden' }}>
      {order.map((key) => parts[key])}
      {/* always last: the "One partner" block, when shown, and the "Let's Start a Conversation" row */}
      <StartConversation partner={s.partner} />
    </main>
  )
}
