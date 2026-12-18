import type { CursorDefinition } from '../types'
import S from '../shared.module.css'
import V from './Wristband.module.css'

/** Event wristband with a snap button */
export const wristband: CursorDefinition = {
  shell: { width: '300px', height: '58px', rotate: '-7deg' },
  Component: ({ name }) => (
    <div className={`${S.base} ${V.band}`}>
      <span className={V.text}>{name}</span>
      <span className={V.snap} />
    </div>
  ),
}
