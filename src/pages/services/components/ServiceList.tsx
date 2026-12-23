import { Fragment } from 'react'
import { Link } from 'react-router'
import type { Service } from '@/cms/types'
import { Lines } from '@/cms/ui'
import { MaskedImage, type MaskLayer } from '@/components/figma/MaskedImage'
import { u } from '@/lib/units'
import { RelatedWork } from '@/shared/related/RelatedWork'
import { line4, listRule, maskService, maskTilt } from '@/assets/figma'
import Style from './ServiceList.module.css'

/* Widths drawn in Figma for each service (design px). New services use the defaults. */
const drawn: Record<string, { headline: number; description: number }> = {
  'event-production-and-mice': { headline: 881, description: 296 },
  'exhibitions-and-pavilions': { headline: 699, description: 314 },
  'btl-and-brand-activations': { headline: 820, description: 296 },
  'packaging-solutions': { headline: 758, description: 351 },
  'merchandise-and-promotional-products': { headline: 722, description: 296 },
}

const straight: MaskLayer[] = [{ src: maskService, w: 326.451, h: 343 }]
const tilted: MaskLayer[] = [...straight, { src: maskTilt, x: -10, y: 0, w: 346.977, h: 343.831 }]

export function ServiceList({ services }: { services: Service[] }) {
  return (
    <div className={Style.list}>
      {services.map((service, index) => (
        <Fragment key={service.id}>
          <section className={Style.service} id={service.slug} aria-labelledby={`service-${index}`} data-section="service">
            <p className={Style.name} data-reveal="rise">{service.name}</p>
            <h2
              id={`service-${index}`}
              className={Style.headline}
              style={{ width: u(drawn[service.slug]?.headline ?? 800) }}
              data-reveal="title"
            >
              <Lines text={service.headline} />
            </h2>

            <div className={Style.body}>
              <MaskedImage media={service.image} crop={service.image_crop} masks={index < 2 ? straight : tilted} data-reveal="image" />
              <div className={Style.details}>
                <p className={Style.description} style={{ width: u(drawn[service.slug]?.description ?? 320) }} data-reveal="rise">
                  {service.description}
                </p>
                <ul className={Style.capabilities}>
                  {service.features.map((item) => (
                    <li key={item} className={Style.capability} data-reveal="rise">
                      <span>{item}</span>
                      <img className={Style.capability_rule} src={listRule} alt="" aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <RelatedWork
              items={service.related}
              fallback={service.home_image}
              link={(project) => <Link to={`/works/${project}`}>View project</Link>}
            />
          </section>
          {index < services.length - 1 && (
            <div className={Style.divider} aria-hidden="true" data-reveal="wipe">
              <img src={line4} alt="" />
            </div>
          )}
        </Fragment>
      ))}
    </div>
  )
}
