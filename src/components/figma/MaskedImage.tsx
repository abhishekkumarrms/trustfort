import type { CSSProperties, HTMLAttributes } from 'react'
import { Photo } from '@/cms/ui'
import type { Crop, Media } from '@/cms/types'
import { u } from '@/lib/units'
import Style from './MaskedImage.module.css'

/** One mask shape in design px. `x`/`y` are relative to the first mask, which is also the picture's box. */
export interface MaskLayer {
  src: string
  x?: number
  y?: number
  w: number
  h: number
}

interface MaskedImageProps extends Omit<HTMLAttributes<HTMLDivElement>, 'style' | 'className'> {
  media: Media | null
  crop?: Crop | null
  /** Extra masks are intersected with the first one (nested Figma mask groups). */
  masks: MaskLayer[]
  sizes?: string
  className?: string
  style?: CSSProperties
}

/** A picture clipped by one or more Figma mask shapes. */
export function MaskedImage({ media, crop, masks, sizes, className, style, ...rest }: MaskedImageProps) {
  const [base] = masks
  const images = masks.map((m) => `url("${m.src}")`).join(', ')
  const positions = masks.map((m) => `${u(m.x ?? 0)} ${u(m.y ?? 0)}`).join(', ')
  const sizesOf = masks.map((m) => `${u(m.w)} ${u(m.h)}`).join(', ')

  const maskStyle: CSSProperties = {
    width: u(base.w),
    height: u(base.h),
    maskImage: images,
    maskPosition: positions,
    maskSize: sizesOf,
    maskRepeat: 'no-repeat',
    WebkitMaskImage: images,
    WebkitMaskPosition: positions,
    WebkitMaskSize: sizesOf,
    WebkitMaskRepeat: 'no-repeat',
    ...(masks.length > 1 ? { maskComposite: 'intersect', WebkitMaskComposite: 'source-in' } : null),
    ...style,
  }

  return (
    <div {...rest} className={className ? `${Style.mask} ${className}` : Style.mask} style={maskStyle}>
      <Photo media={media} crop={crop} className={Style.image} sizes={sizes ?? `${Math.round(base.w * 1.5)}px`} loading="lazy" decoding="async" />
    </div>
  )
}
