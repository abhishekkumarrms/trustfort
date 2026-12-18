import type { CursorDefinition } from '../types'
import { Mark } from '../Mark'
import S from '../shared.module.css'
import V from './Tag.module.css'

/** All-access luggage-style tag */
export const tag: CursorDefinition = {
  shell: { width: '210px', height: '120px', rotate: '6deg' },
  Component: ({ name, logo }) => (
    <div className={`${S.base} ${V.tag}`}>
      <span className={V.hole} />
      <div className={V.body}>
        <span className={S.small}>All access</span>
        <Mark name={name} logo={logo} />
      </div>
    </div>
  ),
}
