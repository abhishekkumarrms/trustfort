import type { NavbarTheme } from '@/config/app.config'

/**
 * Data a route can attach via `handle`.
 * - `navbarTheme`: a theme name from `appConfig.navbar.themes`, or a full theme object for this route only.
 * - `scrollThreshold` (px): when the navbar colours switch to the `scrolled` style.
 * - `menuThreshold` (px): on desktop, when the navigation links collapse into the hamburger.
 */
export interface RouteHandle {
  navbarTheme?: string | NavbarTheme
  scrollThreshold?: number
  menuThreshold?: number
  /** Hide the footer's "Let's Start a Conversation" row (for pages that end with their own CTA). */
  hideFooterCta?: boolean
}
