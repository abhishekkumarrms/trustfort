import type { CursorDefinition } from '../types'
import { Mark, pad } from '../Mark'
import S from '../shared.module.css'
import V from './Cue.module.css'

/** Show-control cue card */
export const cue: CursorDefinition = {
  shell: { width: '260px', height: '116px', rotate: '-2deg' },
  Component: ({ name, logo, number }) => (
    <div className={`${S.base} ${V.cue}`}>
      <div className={V.row}>
        <span>Cue {pad(number)}</span>
        <span className={V.go}>Go</span>
      </div>
      <Mark name={name} logo={logo} />
    </div>
  ),
}
