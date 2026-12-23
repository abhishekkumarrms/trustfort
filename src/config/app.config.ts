export interface NavbarStyle {
  color: string
  background: string
}

export interface NavbarTheme {
  top: NavbarStyle
  scrolled: NavbarStyle
}

export interface MenuConfig {
  background: string
  color: string
  /** Image shown beside the menu on desktop, and above the footer on mobile. Leave empty for a placeholder. */
  image: string
}

export interface AppConfig {
  name: string
  navbar: {
    scrollThreshold: number
    menuThreshold: number
    desktopBreakpoint: number
    defaultTheme: string
    themes: Record<string, NavbarTheme>
    menu: MenuConfig
  }
  preloader: {
    enabled: boolean
    storageKey: string
    wordmark: string
    background: string
    fillDuration: number
    exitDuration: number
  }
  transitions: {
    leave: { duration: number; ease: string; scale: number; rotate: number; y: number }
    enter: { duration: number; ease: string }
  }
  easings: Record<string, string>
  smoothScroll: {
    lerp: number
  }
}

/** Behaviour and motion. Text, menus and links come from the admin panel. */
export const appConfig: AppConfig = {
  name: 'TrustFort',

  navbar: {
    scrollThreshold: 80,
    menuThreshold: 80,
    desktopBreakpoint: 1024,
    defaultTheme: 'light',
    menu: {
      background: '#111111',
      color: '#ffffff',
      image: '',
    },
    themes: {
      light: {
        top: { color: '#111111', background: 'transparent' },
        scrolled: { color: '#111111', background: 'transparent' },
      },
      dark: {
        top: { color: '#ffffff', background: 'transparent' },
        scrolled: { color: '#111111', background: 'transparent' },
      },
    },
  },

  preloader: {
    enabled: true,
    storageKey: 'preloaderPlayed',
    wordmark: 'TrustFort',
    background: '#e01e37',
    fillDuration: 2,
    exitDuration: 1,
  },

  transitions: {
    leave: { duration: 0.75, ease: 'power2.inOut', scale: 0.85, rotate: 2.5, y: -100 },
    enter: { duration: 1.25, ease: 'loader' },
  },

  easings: {
    loader: '0.65, 0.01, 0.05, 0.99',
  },

  smoothScroll: {
    lerp: 0.12,
  },
}
