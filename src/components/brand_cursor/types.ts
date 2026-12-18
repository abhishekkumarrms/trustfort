import type { CSSProperties, ComponentType } from 'react'

/** What every cursor design receives. */
export interface BrandCursorProps {
  /** Brand name */
  name: string
  /** Optional logo URL (shown instead of the name where the design supports it) */
  logo?: string
  /** Brand colour */
  accent: string
  /** Text colour on top of `accent` */
  ink: string
  /** Position in the list (1-based) and list size, e.g. "No. 03 / 16" */
  number: number
  total: number
}

/** A cursor design: its popup size/tilt (`shell`) plus the component that draws it. */
export interface CursorDefinition {
  /** Size and tilt of the cursor popup, e.g. { width: '240px', height: '140px', rotate: '-4deg' } */
  shell: CSSProperties
  Component: ComponentType<BrandCursorProps>
}
