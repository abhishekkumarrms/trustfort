import { useRef, useState } from 'react'
import { useContent } from '@/cms/store'
import { useReveal } from '@/animations/useReveal'
import { PageIntro } from '@/components/figma/PageIntro'
import { ClosingStatement } from '@/components/figma/ClosingStatement'
import { Partners } from '@/pages/home/components/Partners'
import { line1, line2, line3, line4 } from '@/assets/figma'
import Style from './ClientsPage.module.css'

/* OpenPencil: web-design › Desktop - 63 */
export function ClientsPage() {
  const ref = useRef<HTMLElement>(null)
  useReveal(ref)
  const { sections, clients } = useContent('pages/clients')
  // one tab per industry that has clients
  const groups = (sections.industries?.items ?? [])
    .map((label, i) => ({ id: `${i}`, label, clients: clients.filter((c) => c.industry === label) }))
    .filter((g) => g.clients.length)
  // opens on the industry with the most clients
  const [active, setActive] = useState(() => [...groups].sort((a, b) => b.clients.length - a.clients.length)[0]?.id)
  const group = groups.find((g) => g.id === active)

  return (
    <main ref={ref} className="page">
      {sections.intro && <PageIntro title={sections.intro.heading} text={sections.intro.text} />}

      {group && (
        <>
      <div className={Style.tabs} role="tablist" aria-label="Client sectors" data-reveal="rise">
        {groups.map((g) => (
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
        <Partners partners={group.clients} heading={`${group.label} clients`} className={Style.marquee} />
      </div>
        </>
      )}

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
