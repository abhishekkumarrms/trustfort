import type { CursorDefinition } from '../types'
import { Mark, pad } from '../Mark'
import S from '../shared.module.css'
import V from './Ticket.module.css'

/** Admit-one ticket with side notches and a tear-off stub */
export const ticket: CursorDefinition = {
  shell: { width: '280px', height: '112px', rotate: '3deg' },
  Component: ({ name, logo, number }) => (
    <div className={`${S.base} ${V.ticket}`}>
      <div className={V.main}>
        <span className={S.small}>Admit one · Client</span>
        <Mark name={name} logo={logo} />
      </div>
      <div className={V.stub}>
        <span>{pad(number)}</span>
      </div>
    </div>
  ),
}
