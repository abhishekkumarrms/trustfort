import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import Style from './RelatedWork.module.css'

/* Used by the website and by the admin preview (admin/src/shared). Keep both copies the same; a test checks it. */

export interface RelatedPicture {
  url: string
  alt: string
  srcset?: { url: string; width: number }[]
}

export interface RelatedItem {
  id: string
  title: string
  image: RelatedPicture | null
  /** Address of the project on the website, when the item has one. */
  project: string | null
}

interface Props {
  items: RelatedItem[]
  /** Shown until an item is chosen, and for items without a picture of their own. */
  fallback: RelatedPicture | null
  link?: (project: string) => ReactNode
}

/**
 * The "Related work" buttons and the picture they change.
 * Pointing at a button shows its picture; leaving brings back the chosen one, or the first picture.
 * A click or tap keeps a picture; the same button, or Escape, lets go of it.
 */
export function RelatedWork({ items, fallback, link }: Props) {
  const id = useId()
  const [pointed, setPointed] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())
  if (!items.length) return null

  const usable = (picture: RelatedPicture | null) => picture !== null && !failed.has(picture.url)
  const base = [fallback, ...items.map((i) => i.image)].find(usable) ?? null
  const current = items.find((i) => i.id === pointed) ?? items.find((i) => i.id === chosen)
  const shown = current && usable(current.image) ? current.id : null
  const fail = (url: string) => setFailed((all) => new Set(all).add(url))

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !(pointed || chosen)) return
    event.stopPropagation()
    setPointed(null)
    setChosen(null)
  }

  return (
    // the buttons and the picture share one area, so moving between them never resets the picture
    <div
      className={Style.related}
      onPointerLeave={() => setPointed(null)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setPointed(null)}
      onKeyDown={onKeyDown}
    >
      <p className={Style.label} id={`${id}-label`} data-reveal="rise">
        Related work
      </p>
      <ul className={Style.pills} aria-labelledby={`${id}-label`}>
        {items.map((item, i) => (
          <li key={item.id} data-reveal="rise">
            <button
              type="button"
              className={[Style.pill, i % 3 === 1 && Style.pill_dark, i % 3 === 2 && Style.pill_regular, item.id === current?.id && Style.pill_on].filter(Boolean).join(' ')}
              aria-pressed={item.id === chosen}
              aria-controls={base ? `${id}-stage` : undefined}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setPointed(item.id)}
              onFocus={(event) => event.currentTarget.matches(':focus-visible') && setPointed(item.id)}
              onClick={() => {
                setChosen(chosen === item.id ? null : item.id)
                setPointed(null)
              }}
            >
              {item.title}
            </button>
          </li>
        ))}
      </ul>
      {base && (
        <div className={Style.frame} data-reveal="rise">
          <div className={Style.stage} id={`${id}-stage`} data-showing={shown ?? 'default'}>
            <Picture picture={base} on={!shown} under onError={fail} />
            {items.map(
              (item) => item.image && usable(item.image) && <Picture key={item.id} picture={item.image} on={item.id === shown} onError={fail} />,
            )}
            {link && current?.project && <span className={Style.link}>{link(current.project)}</span>}
          </div>
        </div>
      )}
    </div>
  )
}

/** The base picture stays underneath, so nothing flashes while another one loads. */
function Picture({ picture, on, under, onError }: { picture: RelatedPicture; on: boolean; under?: boolean; onError: (url: string) => void }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <img
      src={picture.url}
      srcSet={picture.srcset?.map((s) => `${s.url} ${s.width}w`).join(', ') || undefined}
      sizes={picture.srcset?.length ? '(max-width: 1023.98px) calc(100vw - 40px), 732px' : undefined}
      alt={on ? picture.alt : ''}
      aria-hidden={on ? undefined : true}
      loading="lazy"
      decoding="async"
      draggable={false}
      ref={(el) => {
        if (el?.complete && el.naturalWidth) setLoaded(true)
      }}
      onLoad={() => setLoaded(true)}
      onError={() => onError(picture.url)}
      className={under ? Style.under : on && loaded ? `${Style.picture} ${Style.on}` : Style.picture}
    />
  )
}
