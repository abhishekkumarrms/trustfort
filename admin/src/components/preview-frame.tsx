'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

const WIDTHS = { desktop: 1180, mobile: 390 }
export type Device = keyof typeof WIDTHS
export const DEVICES: { value: Device; label: string }[] = [
  { value: 'desktop', label: 'Desktop' },
  { value: 'mobile', label: 'Mobile' },
]

/* The website's own variables (src/index.css), so its components look the same here. */
const SITE = `
  :root { --s: min(1px, calc(100vw / 1440)); --color-brand: #e01e37;
    --font-display: 'Urbanist Variable', system-ui, sans-serif; --font-body: var(--font-display); --font-ui: var(--font-display); }
  html { scrollbar-gutter: auto; }
  body { margin: 0; background: transparent; color: #111; font-family: var(--font-display); overflow: hidden; }
`

/**
 * Draws website components in a window of their own, as wide as the chosen device and scaled to fit.
 * Sizes and breakpoints then behave exactly as on the website.
 */
export function PreviewFrame({ device, label, className, children }: { device: Device; label: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [body, setBody] = useState<HTMLElement | null>(null)
  const [room, setRoom] = useState(0)
  const [height, setHeight] = useState(0)
  const width = WIDTHS[device]
  const scale = room ? Math.min(1, room / width) : 1

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!body) return
    const content = body.firstElementChild
    if (!content) return
    const observer = new ResizeObserver(() => setHeight(content.getBoundingClientRect().height))
    observer.observe(content)
    // styles added later, such as a component loaded after this one
    const copy = new MutationObserver(() => dress(body.ownerDocument))
    copy.observe(document.head, { childList: true })
    return () => {
      observer.disconnect()
      copy.disconnect()
    }
  }, [body])

  return (
    <div ref={box} className={cn('overflow-x-hidden overflow-y-auto rounded-sm border border-line bg-white', className)}>
      <div className="mx-auto overflow-hidden" style={{ width: width * scale, height: height * scale }}>
        <iframe
          title={label}
          className="block origin-top-left border-0"
          style={{ width, height: height || 400, transform: `scale(${scale})` }}
          ref={(el) => {
            const doc = el?.contentDocument
            if (!doc || doc.body === body) return
            // an empty frame would otherwise use the browser's old layout rules
            doc.open()
            doc.write('<!doctype html><html lang="en"><head></head><body></body></html>')
            doc.close()
            dress(doc)
            setBody(doc.body)
          }}
        />
      </div>
      {body && createPortal(<div>{children}</div>, body)}
    </div>
  )
}

function dress(doc: Document) {
  doc.head.replaceChildren(...[...document.head.querySelectorAll('link[rel="stylesheet"], style')].map((el) => doc.importNode(el, true)))
  const site = doc.createElement('style')
  site.textContent = SITE
  doc.head.append(site)
}
