import { Link } from 'react-router'
import zonal from '@/assets/work/zonal-council/01.jpg'
import { proofRows } from '../infrastructure.data'
import Style from './Minimal.module.css'

export function ProofLedger() {
  return (
    <section className={Style.section} data-section="proof" aria-labelledby="proof-title">
      <div className={Style.inner}>
        <div className={Style.content}>
          <h2 id="proof-title" className={Style.title} data-reveal="title">
            Built to execute, <span className={Style.muted}>not just conceptualise.</span>
          </h2>

          <figure className={Style.photo}>
            <div className={Style.photo_frame} data-reveal="image">
              <img
                className={Style.photo_img}
                src={zonal}
                alt="Central Zonal Council meeting, Varanasi"
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption className={Style.photo_caption}>Central Zonal Council meeting, Varanasi, 2025</figcaption>
          </figure>

          <ul className={Style.grid}>
            {proofRows.map((row) => (
              <li key={row.title} className={Style.cell} data-reveal="rise">
                <p className={Style.cell_meta}>{row.meta}</p>
                <h3 className={Style.cell_title}>{row.title}</h3>
                <p className={Style.cell_text}>
                  {row.count && <span data-count>{row.count}</span>}
                  {row.detail}
                </p>
              </li>
            ))}
          </ul>

          <p className={Style.also} data-reveal="rise">
            Also: The Luxo Show · Bithoor Mahotsav 2024 · IIA AGM Goa 2024
          </p>
          <Link to="/works" className={Style.link}>
            See the work
          </Link>
        </div>
      </div>
    </section>
  )
}
