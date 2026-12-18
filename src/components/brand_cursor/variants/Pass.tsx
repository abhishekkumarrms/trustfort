import type { CursorDefinition } from '../types'
import { Mark, pad } from '../Mark'
import S from '../shared.module.css'
import V from './Pass.module.css'

/** Lanyard badge */
export const pass: CursorDefinition = {
  shell: { width: '230px', height: '140px', rotate: '-4deg' },
  Component: ({ name, logo, number, total }) => (
    <div className={`${S.base} ${V.pass}`}>
      <div className={V.top}>
        <span className={V.slot} />
        <span>Client</span>
        <span>
          No. {pad(number)} / {pad(total)}
        </span>
      </div>
      <div className={V.body}>
        <Mark name={name} logo={logo} />
      </div>
      <div className={V.foot}>
        <span>TrustFort</span>
        <span className={S.barcode} />
      </div>
    </div>
  ),
}
