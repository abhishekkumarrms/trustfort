import type { CSSProperties } from 'react'
import { cursorRegistry, type CursorVariant } from './registry'
import type { BrandCursorProps } from './types'

/** Renders the chosen design with the brand colours available as --accent / --ink. */
export function BrandCursor({ variant, ...props }: BrandCursorProps & { variant: CursorVariant }) {
  const { Component } = cursorRegistry[variant]
  const vars = { '--accent': props.accent, '--ink': props.ink, display: 'contents' } as CSSProperties
  return (
    <div style={vars}>
      <Component {...props} />
    </div>
  )
}
