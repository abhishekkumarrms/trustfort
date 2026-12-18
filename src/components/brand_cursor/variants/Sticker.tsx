import type { CursorDefinition } from '../types'
import { Mark } from '../Mark'
import S from '../shared.module.css'
import V from './Sticker.module.css'

/** Round die-cut sticker */
export const sticker: CursorDefinition = {
  shell: { width: '170px', height: '170px', rotate: '-10deg' },
  Component: ({ name, logo }) => (
    <div className={`${S.base} ${V.sticker}`}>
      <span className={V.star}>★</span>
      <Mark name={name} logo={logo} className={V.mark} />
      <span className={S.small}>Our client</span>
    </div>
  ),
}
