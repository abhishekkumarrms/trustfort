import { u } from '@/lib/units'
import { photoBooth, photoCollage1, photoCollage2, photoCollage4, photoCollage5 } from '@/assets/figma'
import Style from './About.module.css'

/* A row of portrait cards across the full width, edge to edge, each dropped by its own amount
   (after the program cards on yes-dancebiennale.dk). `drop` is in design px at 1440 wide.
   `depth` is a very slight parallax: the card drifts ±80 × depth px across the screen
   (data-parallax, see useReveal), so 0.1–0.25 is only 8–20px, each card a little different. */
const cards = [
  { src: photoBooth, caption: 'Conference stage', drop: 78, depth: 0.18 },
  { src: photoCollage4, caption: 'Exhibition pavilion', drop: 0, depth: 0.1 },
  { src: photoCollage1, caption: 'Brand activation', drop: 16, depth: 0.22 },
  { src: photoCollage5, caption: 'Branded packaging', drop: 54, depth: 0.14 },
  { src: photoCollage2, caption: 'Merchandise & kits', drop: 30, depth: 0.25 },
]

export function AboutOpening() {
  return (
    <section className={Style.intro} aria-label="Our work" data-section="opening">
      <div className={Style.collage}>
        {cards.map(({ src, caption, drop, depth }) => (
          <figure
            key={src}
            className={Style.card_tile}
            style={{ marginTop: u(drop) }}
            data-reveal="image"
            data-parallax={depth}
          >
            <img src={src} alt={caption} loading="lazy" draggable={false} />
            <figcaption className={Style.card_caption}>{caption}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
