import { Link } from 'react-router'
import type { InfrastructureSections } from '@/cms/types'
import { Photo } from '@/cms/ui'
import Style from './Minimal.module.css'

export function ProofLedger({ content }: { content: InfrastructureSections['proof'] }) {
  return (
    <section className={Style.section} data-section="proof" aria-labelledby="proof-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="proof-title" className={Style.title} data-reveal="title">
            {content.title} <span className={Style.muted}>{content.title_muted}</span>
          </h2>

          {content.image && (
          <figure className={Style.photo}>
            <div className={Style.photo_frame} data-reveal="image">
              <Photo
                media={content.image}
                className={Style.photo_img}
                loading="lazy"
                decoding="async"
              />
            </div>
            {content.caption && <figcaption className={Style.photo_caption}>{content.caption}</figcaption>}
          </figure>
          )}

          <ul className={Style.grid}>
            {content.items.map((row) => (
              <li key={row.title} className={Style.cell} data-reveal="rise">
                <p className={Style.cell_meta}>{row.meta}</p>
                <h3 className={Style.cell_title}>{row.title}</h3>
                <p className={Style.cell_text}>
                  {row.count && <span data-count>{row.count}</span>}
                  {row.count && ' '}
                  {row.detail}
                </p>
              </li>
            ))}
          </ul>

          {content.also && (
            <p className={Style.also} data-reveal="rise">
              {content.also}
            </p>
          )}
          {content.link_label && (
            <Link to="/works" className={Style.link}>
              {content.link_label}
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
