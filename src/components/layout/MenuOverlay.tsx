import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useContent } from '@/cms/store'
import { CmsLink } from '@/cms/ui'
import { appConfig } from '@/config/app.config'
import { gsap, useGSAP } from '@/lib/gsap'
import { MenuLink } from './MenuLink'
import { MenuPreview } from './MenuPreview'
import './MenuOverlay.css'

interface MenuOverlayProps {
  open: boolean
  onClose: () => void
}

export function MenuOverlay({ open, onClose }: MenuOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<gsap.core.Timeline | null>(null)
  const { menu } = appConfig.navbar
  const { navigation, cta, social } = useContent('site')
  const items = navigation.main ?? []
  const { pathname } = useLocation()
  const [hovered, setHovered] = useState<number | null>(null)

  // the graphic follows the link under the pointer or keyboard focus, else the page you are on
  const routeIndex = items.findIndex((item) =>
    item.url === '/' ? pathname === '/' : pathname === item.url || pathname.startsWith(`${item.url}/`),
  )
  const previewIndex = (open ? hovered : null) ?? Math.max(routeIndex, 0)

  useGSAP(
    () => {
      const overlay = overlayRef.current
      if (!overlay) return

      const timeline = gsap.timeline({
        paused: true,
        onReverseComplete: () => {
          overlay.style.visibility = 'hidden'
        },
      })

      timeline
        .fromTo(
          overlay,
          { clipPath: 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'loader' },
        )
        .fromTo(
          overlay.querySelectorAll('.menu-overlay__item'),
          { yPercent: 110 },
          { yPercent: 0, duration: 0.8, ease: 'loader', stagger: 0.06 },
          0.25,
        )
        .fromTo(
          overlay.querySelectorAll('.menu-overlay__media, .menu-overlay__footer'),
          { autoAlpha: 0, y: 24 },
          { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out', stagger: 0.08 },
          0.45,
        )

      timelineRef.current = timeline
    },
    { scope: overlayRef },
  )

  useEffect(() => {
    const timeline = timelineRef.current
    const overlay = overlayRef.current
    if (!timeline || !overlay) return

    if (open) {
      overlay.style.visibility = 'visible'
      timeline.play()
    } else {
      timeline.reverse()
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  return (
    <div
      ref={overlayRef}
      className="menu-overlay"
      style={{ background: menu.background, color: menu.color }}
      aria-hidden={!open}
      data-lenis-prevent
    >
      <div className="menu-overlay__body">
        <nav className="menu-overlay__nav" aria-label="Full menu">
          <ul className="menu-overlay__list" onMouseLeave={() => setHovered(null)}>
            {items.map((item, i) => (
              <li key={item.url} className="menu-overlay__mask">
                <MenuLink
                  to={item.url}
                  className="menu-overlay__item"
                  activeClass="active"
                  onClick={onClose}
                  onMouseEnter={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                >
                  <span className="menu-overlay__arrow" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path
                        d="M4 12H20M20 12L14 6M20 12L14 18"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="menu-overlay__label">{item.label}</span>
                </MenuLink>
              </li>
            ))}
          </ul>
        </nav>

        <div
          className={menu.image ? 'menu-overlay__media menu-overlay__media--photo' : 'menu-overlay__media'}
          style={menu.image ? { backgroundImage: `url(${menu.image})` } : undefined}
          aria-hidden="true"
        >
          {/* no photo set: footage or a photo that changes with the page being pointed at */}
          {!menu.image && items.length > 0 && <MenuPreview item={items[previewIndex] ?? items[0]} open={open} />}
        </div>

        <div className="menu-overlay__footer">
          <div className="menu-overlay__extra">
            {cta.menu_title && <h2 className="menu-overlay__title">{cta.menu_title}</h2>}
            {cta.menu_text && <p className="menu-overlay__text">{cta.menu_text}</p>}
          </div>
          <ul className="menu-overlay__socials">
            {social.links.map((link) => (
              <li key={link.url}>
                <CmsLink to={link.url}>{link.label}</CmsLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
