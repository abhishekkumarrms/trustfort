import type { CSSProperties, HTMLAttributes } from 'react'
import { u } from '@/lib/units'
import Style from './MaskedImage.module.css'

/** One mask shape, positioned inside the image box exactly as in Figma (design px). */
export interface MaskLayer {
  src: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * An image clipped by one or more Figma mask shapes.
 * `w`/`h` is the image box; the element itself takes the size of the first mask,
 * so the parent can place it at the visible position from the design.
 * Extra masks are intersected with the first one (nested Figma mask groups).
 */
export interface MaskedImageSpec {
  src: string
  w: number
  h: number
  masks: MaskLayer[]
}

interface MaskedImageProps extends MaskedImageSpec, Omit<HTMLAttributes<HTMLDivElement>, 'style' | 'className'> {
  alt?: string
  className?: string
  style?: CSSProperties
}

export function MaskedImage({ src, w, h, masks, alt = '', className, style, ...rest }: MaskedImageProps) {
  const [base] = masks
  const images = masks.map((m) => `url("${m.src}")`).join(', ')
  const positions = masks.map((m) => `${u(m.x - base.x)} ${u(m.y - base.y)}`).join(', ')
  const sizes = masks.map((m) => `${u(m.w)} ${u(m.h)}`).join(', ')
  const composite = masks.length > 1

  const maskStyle: CSSProperties = {
    width: u(base.w),
    height: u(base.h),
    maskImage: images,
    maskPosition: positions,
    maskSize: sizes,
    maskRepeat: 'no-repeat',
    WebkitMaskImage: images,
    WebkitMaskPosition: positions,
    WebkitMaskSize: sizes,
    WebkitMaskRepeat: 'no-repeat',
    ...(composite ? { maskComposite: 'intersect', WebkitMaskComposite: 'source-in' } : null),
    ...style,
  }

  return (
    <div {...rest} className={className ? `${Style.mask} ${className}` : Style.mask} style={maskStyle}>
      <img
        className={Style.image}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        style={{ left: u(-base.x), top: u(-base.y), width: u(w), height: u(h) }}
      />
    </div>
  )
}
