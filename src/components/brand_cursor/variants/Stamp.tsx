import { useId } from 'react'
import type { BrandCursorProps, CursorDefinition } from '../types'
import { Mark, pad } from '../Mark'
import S from '../shared.module.css'
import V from './Stamp.module.css'

function Stamp({ name, logo, number }: BrandCursorProps) {
  const ringId = useId()
  return (
    <div className={`${S.base} ${V.stamp}`}>
      <svg className={V.ring} viewBox="0 0 160 160" aria-hidden="true">
        <defs>
          <path id={ringId} d="M80,80 m-62,0 a62,62 0 1,1 124,0 a62,62 0 1,1 -124,0" />
        </defs>
        {/* textLength stretches the text to exactly one lap (2π·62 ≈ 389), so the ends meet cleanly */}
        <text>
          <textPath href={`#${ringId}`} textLength={386} lengthAdjust="spacing">
            {`TRUSTFORT · TRUSTED CLIENT · ${pad(number)} · TRUSTFORT · TRUSTED CLIENT · ${pad(number)} ·`}
          </textPath>
        </text>
      </svg>
      <div className={V.core}>
        <Mark name={name} logo={logo} className={V.mark} />
      </div>
    </div>
  )
}

/** Rubber stamp with a rotating ring of text */
export const stamp: CursorDefinition = {
  shell: { width: '160px', height: '160px', rotate: '0deg' },
  Component: Stamp,
}
