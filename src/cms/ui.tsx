import { Fragment, type ComponentPropsWithoutRef } from 'react'
import { Link } from 'react-router'
import type { Crop, Media } from './types'

/** Text saved with line breaks, as separate lines. */
export const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean)
/** The same text on one line. */
export const oneLine = (text: string) => lines(text).join(' ')
/** Paragraphs are separated by a blank line. */
export const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

export function Lines({ text }: { text: string }) {
  return lines(text).map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {line}
    </Fragment>
  ))
}

export const srcSet = (media: Media) => media.srcset?.map((s) => `${s.url} ${s.width}w`).join(', ') || undefined

type PhotoProps = Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'srcSet'> & {
  media: Media | null
  crop?: Crop | null
}

/** A picture from the CMS. The parent must be positioned when `crop` zooms in. */
export function Photo({ media, crop, alt, sizes = '100vw', style, ...rest }: PhotoProps) {
  if (!media) return null
  const at = crop && `${crop.x}% ${crop.y}%`
  const image = (
    <img {...rest} sizes={media.srcset?.length ? sizes : undefined} srcSet={srcSet(media)} src={media.url} alt={alt ?? media.alt} style={{ ...style, ...(at && { objectPosition: at }) }} />
  )
  // the zoom sits on a wrapper, so it never fights the scroll animations on the picture itself
  if (!at || crop.zoom === 1) return image
  return <span style={{ position: 'absolute', inset: 0, display: 'block', transform: `scale(${crop.zoom})`, transformOrigin: at }}>{image}</span>
}

/** A link saved in the CMS: a page of this site, or any other address. */
export function CmsLink({ to, ...rest }: ComponentPropsWithoutRef<'a'> & { to: string }) {
  if (to.startsWith('/') || to.startsWith('#')) return <Link to={to} {...rest} />
  const web = /^https?:/.test(to)
  return <a href={to} {...(web && { target: '_blank', rel: 'noopener noreferrer' })} {...rest} />
}
