import { useRef, useState } from 'react'
import { useReveal } from '@/animations/useReveal'
import { PageIntro } from '@/components/figma/PageIntro'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { Partners } from '@/pages/home/components/Partners'
import { line1, line2, line3, line4 } from '@/assets/figma'
import { clientGroups, defaultGroup, partnersFor } from './clients.data'
import Style from './ClientsPage.module.css'

/* OpenPencil: web-design › Desktop - 63 */
export function ClientsPage() {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)
  const [active, setActive] = useState(defaultGroup)
  const group = clientGroups.find((g) => g.id === active) ?? clientGroups[0]

  return (
    <main ref={ref} className="page">
      <PageIntro
        title="Experience across brands, institutions and industries."
        text="TrustFort’s experience spans e-commerce, q-commerce, technology, healthcare, real estate, building materials, finance, industry bodies and public programmes."
      />

      <div className={Style.tabs} role="tablist" aria-label="Client sectors" data-reveal="rise">
        {clientGroups.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            id={`clients-tab-${g.id}`}
            aria-selected={g.id === group.id}
            aria-controls="clients-panel"
            className={g.id === group.id ? `${Style.tab} ${Style.tab_active}` : Style.tab}
            onClick={() => setActive(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div
        id="clients-panel"
        role="tabpanel"
        aria-labelledby={`clients-tab-${group.id}`}
        className={Style.panel}
        // a new sector: the marquee starts over with its own logos
        key={group.id}
      >
        <Partners partners={partnersFor(group)} heading={`${group.label} clients`} className={Style.marquee} />
      </div>

      <div className={Style.closing}>
        <ClosingStatement />
      </div>

      {/* the intro's four rules again, mirrored: lightest at the top */}
      <div className={Style.rules} aria-hidden="true" data-reveal="wipe">
        {[line4, line3, line2, line1].map((src, i) => (
          <img key={src} className={Style.rule} src={src} alt="" style={{ top: `calc(${i * 20} * var(--s))` }} />
        ))}
      </div>
    </main>
  )
}
