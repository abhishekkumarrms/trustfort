import { useRef } from 'react'
import { useReveal } from '@/animations/useReveal'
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
  useReveal(ref)

  return (
    <main ref={ref} className="page">
      <InfraHero />
      <MarqueeBand />
      <ProductionLine />
      <CapabilityGrid />
      <HandoffCompare />
      <RunSheet />
      <ProofLedger />
      <BuildCta />
    </main>
  )
}
