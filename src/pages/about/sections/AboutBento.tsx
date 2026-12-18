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
  photoBentoTilted,
  photoFestival,
  photoTestimonial,
  starIcon,
  wordmarkSmall,
} from '@/assets/figma'
import Style from './About.module.css'

/* Map pins, top-left in design px inside the map card. */
const pins: [number, number][] = [
  [119, 113], [160, 167], [114, 217], [114, 278], [196, 195], [127, 90],
  [242, 148], [139, 195], [100, 158], [70, 185], [146, 159], [174, 162],
]

const stats = [
  { value: '50+', label: 'Events Delivered' },
  { value: '78+', label: 'Brands & Institutions' },
  { value: '36+', label: 'Cities Reached' },
  { value: '10+', label: 'Years of Experience' },
]

export function AboutBento() {
  return (
    <section className={Style.bento} aria-labelledby="about-bento-title" data-section="bento">
      <h2 id="about-bento-title" className={Style.bento_title} data-reveal="title">
        No hiring fuss, no onboarding wait just creativity on demand.
      </h2>
      <p className={Style.bento_sub} data-reveal="rise">No gimmicks. No empty promises. Just great design and strategy that work.</p>

      <div className={Style.bento_grid}>
        {/* Tilted photo */}
        <div
          className={`${Style.cell} ${Style.cell_tilted}`}
          data-reveal="rise"
          style={{ maskImage: `url("${maskBentoTilted}")`, WebkitMaskImage: `url("${maskBentoTilted}")` }}
        >
          <img src={photoBentoTilted} alt="Branded event set" loading="lazy" />
        </div>

        {/* Statement */}
        <div className={`${Style.cell} ${Style.cell_statement}`} data-reveal="rise">
          <h3 className={Style.statement_title}>
            Ideas Built.
            <br />
            Impact Delivered.
          </h3>
          <p className={Style.statement_text}>
            TrustFort plans, produces and delivers high-impact events, exhibitions and physical brand
            solutions—bringing every moving part under one accountable team.
          </p>
        </div>

        {/* Case */}
        <article className={`${Style.cell} ${Style.cell_case}`} data-reveal="rise">
          <MaskedImage
            src={photoFestival}
            w={438.694}
            h={291.866}
            masks={[{ src: maskBentoFestival, x: 82.398, y: 56.354, w: 273, h: 220 }]}
            alt="Festival crowd in front of a lit stage"
          />
          <p className={Style.case_meta}>VARANASI . 24 JUNE 2025</p>
          <h3 className={Style.case_title}>25th Meeting of the Central Zonal Council</h3>
        </article>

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
          <p className={Style.rating}>
            4.9<span>/5</span>
          </p>
          <div className={Style.stars} aria-label="Rated 4.9 out of 5">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={Style.star}>
                <img src={starIcon} alt="" />
              </span>
            ))}
          </div>
          <p className={Style.customers_value}>
            70+
          </p>
          <p className={Style.customers_label}>Happy customers</p>
          <p className={Style.map_text}>
            Based in Lucknow and supported by execution partners across India, TrustFort can support flagship
            single-city events as well as rapid multi-location programmes.
          </p>
        </div>

        {/* Testimonial */}
        <figure className={`${Style.cell} ${Style.cell_quote}`} data-reveal="rise">
          <MaskedImage
            src={photoTestimonial}
            w={800}
            h={446}
            masks={[{ src: maskBentoTestimonial, x: 285, y: 8, w: 273, h: 399 }]}
            alt=""
          />
          <img className={Style.quote_mark} src={markSmall} alt="" aria-hidden="true" />
          <img className={Style.quote_wordmark} src={wordmarkSmall} alt="TrustFort" />
          <blockquote className={Style.quote_text}>
            “What felt impossible, Lume made real — and genuinely transformative.”
          </blockquote>
          <figcaption className={Style.quote_author}>
            <img className={Style.quote_avatar} src={avatar} alt="" aria-hidden="true" />
            <span className={Style.quote_name}>Sandeep Rajput</span>
            <span className={Style.quote_role}>Founder</span>
          </figcaption>
        </figure>

        {/* Stats */}
        <ul className={Style.stats}>
          {stats.map((s) => (
            <li key={s.label} className={Style.stat} data-reveal="rise">
              <span className={Style.stat_value}>
                {s.value}
              </span>
              <span className={Style.stat_label}>{s.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
