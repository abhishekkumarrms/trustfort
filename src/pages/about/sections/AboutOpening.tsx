import type { AboutSections } from '@/cms/types'
import { Photo } from '@/cms/ui'
import { u } from '@/lib/units'
import Style from './About.module.css'

/* A row of portrait cards across the full width, edge to edge, each dropped by its own amount
   (after the program cards on yes-dancebiennale.dk). `drop` is in design px at 1440 wide.
   `depth` is a very slight parallax: the card drifts ±80 × depth px across the screen
   (data-parallax, see useReveal), so 0.1–0.25 is only 8–20px, each card a little different. */
const places = [
  { drop: 78, depth: 0.18 },
  { drop: 0, depth: 0.1 },
  { drop: 16, depth: 0.22 },
  { drop: 54, depth: 0.14 },
  { drop: 30, depth: 0.25 },
]

export function AboutOpening({ cards }: { cards: AboutSections['photos']['cards'] }) {
  return (
    <section className={Style.intro} aria-label="Our work" data-section="opening">
      <div className={Style.collage}>
        {cards.map(({ image, caption }, i) => (
          <figure
            key={i}
            className={Style.card_tile}
            style={{ marginTop: u(places[i].drop) }}
            data-reveal="image"
            data-parallax={places[i].depth}
          >
            <Photo media={image} sizes="(max-width: 1023px) 50vw, 20vw" loading="lazy" draggable={false} />
            {caption && <figcaption className={Style.card_caption}>{caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  )
}
