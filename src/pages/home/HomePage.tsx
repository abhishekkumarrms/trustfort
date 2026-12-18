import { Hero } from './components/Hero'
import { About } from './components/About'
import { Partners } from './components/Partners'
import { FeaturedWorks } from './components/FeaturedWorks'
import { WhatWeDo } from './components/WhatWeDo'
import { InfrastructureCapabilities } from './components/InfrastructureCapabilities'
import { StartConversation } from './components/StartConversation'
import { Handover } from './components/Handover'
// import { Experience } from './components/Experience'
// import { MarqueeCarousel } from './components/MarqueeCarousel'

export function HomePage() {
  return (
    <main className="page" style={{ overflowX: 'hidden' }}>
      <Hero />
      <About />
      <Partners/>
      <Handover />
      <FeaturedWorks />
      <WhatWeDo />
      <InfrastructureCapabilities />
      <StartConversation />
      {/* <Experience /> */}
      {/* <MarqueeCarousel /> */}
    </main>
  )
}
