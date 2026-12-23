import { useRef, type ReactNode } from 'react'
import { useReveal } from '@/animations/useReveal'
import { useContent } from '@/cms/store'
import { InfraHero } from './sections/InfraHero'
import { MarqueeBand } from './sections/MarqueeBand'
import { ProductionLine } from './sections/ProductionLine'
import { CapabilityGrid } from './sections/CapabilityGrid'
import { HandoffCompare } from './sections/HandoffCompare'
import { RunSheet } from './sections/RunSheet'
import { ProofLedger } from './sections/ProofLedger'
import { BuildCta } from './sections/BuildCta'

/** Infrastructure: a production line you can scroll, from file to floor. */
export function InfrastructurePage() {
  const ref = useRef<HTMLElement>(null)
  const { order, sections: s } = useContent('pages/infrastructure')
  useReveal(ref)

  const parts: Record<string, ReactNode> = {
    hero: s.hero && <InfraHero key="hero" content={s.hero} />,
    stages: s.stages && <MarqueeBand key="stages" items={s.stages.items} />,
    stations: s.stations && <ProductionLine key="stations" content={s.stations} />,
    capabilities: s.capabilities && <CapabilityGrid key="capabilities" content={s.capabilities} />,
    handoffs: s.handoffs && <HandoffCompare key="handoffs" content={s.handoffs} />,
    'run-sheet': s['run-sheet'] && <RunSheet key="run-sheet" content={s['run-sheet']} />,
    proof: s.proof && <ProofLedger key="proof" content={s.proof} />,
    cta: s.cta && <BuildCta key="cta" content={s.cta} />,
  }

  return (
    <main ref={ref} className="page">
      {order.map((key) => parts[key])}
    </main>
  )
}
