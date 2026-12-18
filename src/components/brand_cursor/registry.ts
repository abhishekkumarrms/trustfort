import type { CSSProperties } from 'react'
import type { CursorDefinition } from './types'
import { pass } from './variants/Pass'
import { ticket } from './variants/Ticket'
import { wristband } from './variants/Wristband'
import { stamp } from './variants/Stamp'
import { tag } from './variants/Tag'
import { sticker } from './variants/Sticker'
import { cue } from './variants/Cue'
import { led } from './variants/Led'
import { label } from './variants/Label'

/**
 * Every available cursor design.
 * To add one: create variants/MyDesign.tsx exporting a CursorDefinition, then add it here.
 * Its key becomes a valid `cursor` value in the data files (TypeScript checks it).
 */
export const cursorRegistry = {
  pass,
  ticket,
  wristband,
  stamp,
  tag,
  sticker,
  cue,
  led,
  label,
} satisfies Record<string, CursorDefinition>

export type CursorVariant = keyof typeof cursorRegistry

export const cursorVariants = Object.keys(cursorRegistry) as CursorVariant[]

/** Styles for the GlobalCursor popup: the design's size/tilt; the design draws its own shape. */
export function brandCursorStyles(variant: CursorVariant): CSSProperties {
  return {
    ...cursorRegistry[variant].shell,
    borderRadius: '0px',
    backgroundColor: 'transparent',
    overflow: 'visible',
    filter: 'drop-shadow(0 18px 30px rgba(0, 0, 0, 0.45))',
  }
}
