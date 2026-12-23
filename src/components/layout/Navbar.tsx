import { useCallback, useEffect, useState } from 'react'
import { NavLink, useMatches } from 'react-router'
import { useContent } from '@/cms/store'
import { appConfig, type NavbarStyle, type NavbarTheme } from '@/config/app.config'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useLenis } from '@/providers/SmoothScrollContext'
import type { RouteHandle } from '@/router/types'
import { Icon } from '../icon'
import { HamburgerButton } from './HamburgerButton'
import { MenuLink } from './MenuLink'
import { MenuOverlay } from './MenuOverlay'
import './Navbar.css'

/** This menu item is drawn as the red button. Remove it from the menu to hide the button. */
const CONTACT = '/contact'

export function Navbar() {
  const matches = useMatches()
  const lenis = useLenis()
  const { navbar } = appConfig
  const { navigation, branding, general } = useContent('site')
  const items = navigation.main ?? []
  const contact = items.find((item) => item.url === CONTACT)
  const [scrollY, setScrollY] = useState(() => window.scrollY)
  const [menuOpen, setMenuOpen] = useState(false)
  const isDesktop = useMediaQuery(`(min-width: ${navbar.desktopBreakpoint}px)`)

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const setOpen = useCallback(
    (next: boolean) => {
      setMenuOpen(next)
      if (next) lenis?.stop()
      else lenis?.start()
    },
    [lenis],
  )

  const closeMenu = useCallback(() => setOpen(false), [setOpen])

  const handles = matches.map((match) => match.handle as RouteHandle | undefined)
  const themeOverride = handles
    .map((handle) => handle?.navbarTheme)
    .findLast((value) => value !== undefined)
  const colorThreshold =
    handles.map((handle) => handle?.scrollThreshold).findLast((value) => value !== undefined) ??
    navbar.scrollThreshold
  const menuThreshold =
    handles.map((handle) => handle?.menuThreshold).findLast((value) => value !== undefined) ??
    navbar.menuThreshold

  const theme: NavbarTheme =
    typeof themeOverride === 'object'
      ? themeOverride
      : navbar.themes[themeOverride ?? navbar.defaultTheme] ?? navbar.themes[navbar.defaultTheme]

  const isColorScrolled = scrollY > colorThreshold
  const isMenuCollapsed = scrollY > menuThreshold
  const themeStyle: NavbarStyle = isColorScrolled ? theme.scrolled : theme.top
  const style: NavbarStyle = menuOpen
    ? { color: navbar.menu.color, background: 'transparent' }
    : themeStyle
  const isBlend = !menuOpen && style.background === 'transparent'
  const color = isBlend ? '#ffffff' : style.color

  // Desktop at the top of the page shows the links; everywhere else uses the hamburger.
  // The Contact button stays on desktop throughout (it is not repeated in the link row).
  const showInlineLinks = isDesktop && !isMenuCollapsed
  const showContact = isDesktop && Boolean(contact)
  const showHamburger = !showInlineLinks
  const inlineLinks = items.filter((item) => item !== contact)

  /* The bar is drawn twice, with the same layout. The first copy carries the logo and links and
     blends with `difference`, so they (and the menu button) read on light and dark pages. The
     second copy sits on top without blending and carries the Contact button, drawn solid so it
     stays visible over busy photos too. Each copy keeps the other's items as invisible placeholders, so both line up. */
  const slots = (layer: 'blend' | 'buttons') => {
    const own = (which: 'links' | 'buttons') => (which === 'links') === (layer === 'blend')
    return (
      <div className="navbar__actions">
        <div
          className="navbar__slot navbar__slot--links"
          data-visible={showInlineLinks}
          data-placeholder={!own('links')}
          inert={!showInlineLinks || !own('links')}
          aria-hidden={!own('links') || undefined}
        >
          <nav aria-label={own('links') ? 'Main' : undefined}>
            <ul className="navbar__links">
              {inlineLinks.map((item) => (
                <li key={item.url}>
                  <MenuLink to={item.url} className="navbar__link" activeClass="is-active">
                    {item.label}
                  </MenuLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div
          className="navbar__slot navbar__slot--contact"
          data-visible={showContact}
          data-placeholder={!own('buttons')}
          inert={!showContact || !own('buttons')}
          aria-hidden={!own('buttons') || undefined}
        >
          {contact && (
            <MenuLink to={contact.url} className="navbar__contact" activeClass="is-active">
              {contact.label}
            </MenuLink>
          )}
        </div>
        <div
          className="navbar__slot navbar__slot--hamburger"
          data-visible={showHamburger}
          data-placeholder={!own('links')}
          inert={!showHamburger || !own('links')}
          aria-hidden={!own('links') || undefined}
        >
          <HamburgerButton open={menuOpen} onToggle={() => setOpen(!menuOpen)} />
        </div>
      </div>
    )
  }

  return (
    <>
      <header
        className={isBlend ? 'navbar navbar--blend' : 'navbar'}
        style={{ color, background: style.background }}
      >
        <NavLink to="/" className="navbar__brand" onClick={closeMenu} aria-label={`${general.site_name}, home`}>
          {branding.logo ? <img className="navbar__logo" src={branding.logo.url} alt="" /> : <Icon color={color} />}
        </NavLink>
        {slots('blend')}
      </header>
      <div className="navbar navbar--buttons">
        <span className="navbar__brand" data-placeholder="true" aria-hidden="true">
          {branding.logo ? <img className="navbar__logo" src={branding.logo.url} alt="" /> : <Icon color="transparent" />}
        </span>
        {slots('buttons')}
      </div>
      <MenuOverlay open={menuOpen} onClose={closeMenu} />
    </>
  )
}
