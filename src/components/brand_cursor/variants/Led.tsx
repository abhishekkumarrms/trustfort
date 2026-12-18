import type { CursorDefinition } from '../types'
import S from '../shared.module.css'
import V from './Led.module.css'

/** LED stage screen with a dot-matrix glow */
export const led: CursorDefinition = {
  shell: { width: '290px', height: '104px', rotate: '0deg' },
  Component: ({ name }) => (
    <div className={`${S.base} ${V.led}`}>
      <span className={V.text}>{name}</span>
    </div>
  ),
}
