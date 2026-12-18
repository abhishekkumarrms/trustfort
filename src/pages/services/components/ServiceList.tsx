import { Fragment } from 'react'
import { MaskedImage } from '@/components/figma/MaskedImage'
import { u } from '@/lib/units'
import { line4, listRule } from '@/assets/figma'
import { services } from '@/data/services'
import Style from './ServiceList.module.css'

export function ServiceList() {
  return (
    <div className={Style.list}>
      {services.map((service, index) => (
        <Fragment key={service.name}>
          <section className={Style.service} aria-labelledby={`service-${index}`} data-section="service">
            <p className={Style.name} data-reveal="rise">{service.name}</p>
            <h2
              id={`service-${index}`}
              className={Style.headline}
              style={{ width: u(service.headlineWidth) }}
              data-reveal="title"
            >
              {service.headline.map((line, i) => (
                <Fragment key={line}>
                  {i > 0 && <br />}
                  {line}
                </Fragment>
              ))}
            </h2>

            <div className={Style.body}>
              <MaskedImage {...service.image} data-reveal="image" />
              <div className={Style.details}>
                <p className={Style.description} style={{ width: u(service.descriptionWidth) }} data-reveal="rise">
                  {service.description}
                </p>
                <ul className={Style.capabilities}>
                  {service.capabilities.map((item) => (
                    <li key={item} className={Style.capability} data-reveal="rise">
                      <span>{item}</span>
                      <img className={Style.capability_rule} src={listRule} alt="" aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className={Style.related_label} data-reveal="rise">Related work</p>
            <ul className={Style.related}>
              {service.related.map((pill) => (
                <li
                  key={pill.label}
                  className={pill.dark ? `${Style.pill} ${Style.pill_dark}` : Style.pill}
                  style={{ width: u(pill.width), fontWeight: pill.weight }}
                  data-reveal="rise"
                >
                  {pill.label}
                </li>
              ))}
            </ul>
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
