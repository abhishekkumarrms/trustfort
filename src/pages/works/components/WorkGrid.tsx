import { Link } from 'react-router'
import { MaskedImage, type MaskedImageSpec } from '@/components/figma/MaskedImage'
import { u } from '@/lib/units'
import {
  maskSquare,
  maskSquareB,
  maskSquareC,
  maskWork2,
  maskWork4,
  maskWork6,
  photoBooth,
  photoCeremony,
  photoCollage4,
  photoCollage5,
  photoConference,
  photoFestivalWork,
} from '@/assets/figma'
import { feed } from '../works.feed'
import Style from './WorkGrid.module.css'

/** Which project each card opens: the photos follow the Figma frame, the copy comes from the feed. */
interface WorkCard {
  project: string
  alt: string
  image: MaskedImageSpec
  /** nudge for the one tile drawn 1px higher in Figma */
  offsetY?: number
}

const cards: WorkCard[] = [
  {
    project: 'open-air-festival', alt: 'Fireworks over a festival stage',
    image: { src: photoFestivalWork, w: 514.131, h: 342.055, masks: [{ src: maskSquareB, x: 123.086, y: 36.624, w: 268, h: 268 }] },
  },
  {
    project: 'exhibition-stage', alt: 'Branded event backdrop',
    image: {
      src: photoBooth, w: 381.419, h: 507.789,
      masks: [
        { src: maskSquare, x: 39.816, y: 189.234, w: 268, h: 268 },
        { src: maskWork2, x: 3.918, y: 133.104, w: 339.81, h: 336.728 },
      ],
    },
  },
  {
    project: 'government-summit', alt: 'Delegates seated at a government conference',
    image: { src: photoConference, w: 439.581, h: 293.813, masks: [{ src: maskSquareB, x: 85.789, y: 20.498, w: 268, h: 268 }] },
  },
  {
    project: 'concert-stage', alt: 'Exhibition pavilion',
    image: {
      src: photoCollage4, w: 282.766, h: 286.639,
      masks: [
        { src: maskSquare, x: 4.02, y: 6.744, w: 268, h: 268 },
        { src: maskWork4, x: -1.293, y: -0.001, w: 284.703, h: 282.12 },
      ],
    },
  },
  {
    project: 'central-zonal-council', alt: 'Dignitaries at a ceremony',
    image: { src: photoCeremony, w: 425.469, h: 283.735, masks: [{ src: maskSquareC, x: 72.883, y: 0.759, w: 268, h: 268 }] },
  },
  {
    project: 'corporate-evening', alt: 'Branded packaging boxes',
    image: {
      src: photoCollage5, w: 390.019, h: 519.573,
      masks: [
        { src: maskSquare, x: 68.09, y: 176.457, w: 268, h: 268 },
        { src: maskWork6, x: 52.906, y: 162.791, w: 299.129, h: 296.414 },
      ],
    },
  },
]

export function WorkGrid() {
  return (
    <ul className={Style.grid} data-section="grid">
      {cards.map((card) => {
        const project = feed.find((p) => p.id === card.project)
        if (!project) return null
        return (
          <li key={card.project} className={Style.card} data-reveal="rise">
            <Link to={`/works/${project.id}`} className={Style.link}>
              <div className={Style.media}>
                <MaskedImage {...card.image} alt={card.alt} style={card.offsetY ? { top: u(card.offsetY) } : undefined} />
              </div>
              <p className={Style.meta}>{project.meta}</p>
              <h2 className={Style.title}>{project.title.replace(/\n/g, ' ')}</h2>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
