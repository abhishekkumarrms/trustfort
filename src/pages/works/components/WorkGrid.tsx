import { Link } from 'react-router'
import { useContent } from '@/cms/store'
import { oneLine } from '@/cms/ui'
import { MaskedImage, type MaskLayer } from '@/components/figma/MaskedImage'
import { maskSquare, maskSquareB, maskSquareC, maskWork2, maskWork4, maskWork6 } from '@/assets/figma'
import Style from './WorkGrid.module.css'

const square = (src: string): MaskLayer => ({ src, w: 268, h: 268 })

/** The six frames from the Figma grid; they repeat when there are more projects. */
const frames: MaskLayer[][] = [
  [square(maskSquareB)],
  [square(maskSquare), { src: maskWork2, x: -35.898, y: -56.13, w: 339.81, h: 336.728 }],
  [square(maskSquareB)],
  [square(maskSquare), { src: maskWork4, x: -5.313, y: -6.745, w: 284.703, h: 282.12 }],
  [square(maskSquareC)],
  [square(maskSquare), { src: maskWork6, x: -15.184, y: -13.666, w: 299.129, h: 296.414 }],
]

export function WorkGrid() {
  const { items } = useContent('projects')
  return (
    <ul className={Style.grid} data-section="grid">
      {items.map((project, i) => (
        <li key={project.id} className={Style.card} data-reveal="rise">
          <Link to={`/works/${project.slug}`} className={Style.link}>
            <div className={Style.media}>
              <MaskedImage media={project.cover ?? project.hero} crop={project.cover_crop} masks={frames[i % frames.length]} sizes="(max-width: 559px) 100vw, 400px" />
            </div>
            <p className={Style.meta}>{project.eyebrow}</p>
            <h2 className={Style.title}>{oneLine(project.title)}</h2>
          </Link>
        </li>
      ))}
    </ul>
  )
}
