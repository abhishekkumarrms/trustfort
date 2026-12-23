import { Link } from 'react-router'
import { useContent } from '@/cms/store'
import type { AboutSections } from '@/cms/types'
import { Lines, oneLine, Photo } from '@/cms/ui'
import { MaskedImage } from '@/components/figma/MaskedImage'
import { u } from '@/lib/units'
import {
  avatar,
  indiaMap,
  mapPin,
  markSmall,
  maskBentoFestival,
  maskBentoTestimonial,
  maskBentoTilted,
  starIcon,
  wordmarkSmall,
} from '@/assets/figma'
import Style from './About.module.css'

/* Map pins, top-left in design px inside the map card. */
const pins: [number, number][] = [
  [119, 113], [160, 167], [114, 217], [114, 278], [196, 195], [127, 90],
  [242, 148], [139, 195], [100, 158], [70, 185], [146, 159], [174, 162],
]

export function AboutBento({ content }: { content: AboutSections['highlights'] }) {
  const { figures } = useContent('site').general
  const { project, testimonial: quote } = content
  return (
    <section className={Style.bento} aria-labelledby="about-bento-title" data-section="bento">
      <h2 id="about-bento-title" className={Style.bento_title} data-reveal="title">
        {content.heading}
      </h2>
      {content.text && <p className={Style.bento_sub} data-reveal="rise">{content.text}</p>}

      <div className={Style.bento_grid}>
        {/* Tilted photo */}
        <div
          className={`${Style.cell} ${Style.cell_tilted}`}
          data-reveal="rise"
          style={{ maskImage: `url("${maskBentoTilted}")`, WebkitMaskImage: `url("${maskBentoTilted}")` }}
        >
          <Photo media={content.photo} sizes="900px" loading="lazy" />
        </div>

        {/* Statement */}
        <div className={`${Style.cell} ${Style.cell_statement}`} data-reveal="rise">
          <h3 className={Style.statement_title}>
            <Lines text={content.statement_title} />
          </h3>
          <p className={Style.statement_text}>
            {content.statement_text}
          </p>
        </div>

        {/* Case */}
        {project && (
          <article className={`${Style.cell} ${Style.cell_case}`} data-reveal="rise">
            <MaskedImage
              media={content.project_image ?? project.cover}
              crop={content.project_image ? { zoom: 1.33, x: 50, y: 78 } : project.cover_crop}
              masks={[{ src: maskBentoFestival, w: 273, h: 220 }]}
            />
            <p className={Style.case_meta}>{project.eyebrow}</p>
            <h3 className={Style.case_title}>
              <Link to={`/works/${project.slug}`}>{oneLine(project.title)}</Link>
            </h3>
          </article>
        )}

        {/* Reach map */}
        <div className={`${Style.cell} ${Style.cell_map}`} data-reveal="rise">
          <img className={Style.map} src={indiaMap} alt="" aria-hidden="true" loading="lazy" />
          {pins.map(([x, y]) => (
            <img
              key={`${x}-${y}`}
              className={Style.pin}
              src={mapPin}
              alt=""
              aria-hidden="true"
              style={{ left: u(x), top: u(y) }}
            />
          ))}
          {content.rating && (
          <>
          <p className={Style.rating}>
            {content.rating}<span>/5</span>
          </p>
          <div className={Style.stars} role="img" aria-label={`Rated ${content.rating} out of 5`}>
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={Style.star}>
                <img src={starIcon} alt="" />
              </span>
            ))}
          </div>
          </>
          )}
          {content.customers && (
            <>
              <p className={Style.customers_value}>{content.customers}</p>
              <p className={Style.customers_label}>{content.customers_label}</p>
            </>
          )}
          <p className={Style.map_text}>{content.reach_text}</p>
        </div>

        {/* Testimonial */}
        <figure className={`${Style.cell} ${Style.cell_quote}`} data-reveal="rise">
          <MaskedImage media={content.quote_photo} crop={{ zoom: 1.12, x: 54, y: 17 }} masks={[{ src: maskBentoTestimonial, w: 273, h: 399 }]} sizes="900px" />
          <img className={Style.quote_mark} src={markSmall} alt="" aria-hidden="true" />
          <img className={Style.quote_wordmark} src={wordmarkSmall} alt="TrustFort" />
          {/* only a testimonial the client has approved is ever sent here */}
          {quote && (
            <div className={Style.quote}>
              <blockquote>“{quote.quote}”</blockquote>
              <figcaption>
                <img src={quote.photo?.url ?? avatar} alt="" />
                <span>
                  <b>{quote.name}</b>
                  {[quote.designation, quote.company].filter(Boolean).join(', ')}
                </span>
              </figcaption>
            </div>
          )}
        </figure>

        {/* Stats */}
        <ul className={Style.stats}>
          {figures.map((s) => (
            <li key={s.label} className={Style.stat} data-reveal="rise">
              <span className={Style.stat_value}>
                {s.value}+
              </span>
              <span className={Style.stat_label}>{s.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
