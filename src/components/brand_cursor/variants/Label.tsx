import type { CursorDefinition } from '../types'
import { Mark, pad } from '../Mark'
import S from '../shared.module.css'
import V from './Label.module.css'

/** Kraft-paper shipping label: suits logistics and delivery brands */
export const label: CursorDefinition = {
  shell: { width: '250px', height: '150px', rotate: '-3deg' },
  Component: ({ name, logo, number, total }) => (
    <div className={`${S.base} ${V.label}`}>
      <div className={V.stripe}>
        <span>Handle with care</span>
        <span>↑ ↑</span>
      </div>
      <div className={V.body}>
        <div className={V.route}>
          <span className={V.key}>From</span>
          <span>TrustFort</span>
          <span className={V.arrow}>→</span>
          <span className={V.key}>To</span>
        </div>
        <Mark name={name} logo={logo} />
      </div>
      <div className={V.foot}>
        <span className={S.barcode} />
        <span>
          Pkg {pad(number)}/{pad(total)}
        </span>
      </div>
    </div>
  ),
}
