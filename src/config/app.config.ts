export interface NavItem {
  label: string
  to: string
}

export interface NavbarStyle {
  color: string
  background: string
}

export interface NavbarTheme {
  top: NavbarStyle
  scrolled: NavbarStyle
}

export interface SocialLink {
  label: string
  href: string
}

export interface MenuConfig {
  background: string
  color: string
  /** Image shown beside the menu on desktop, and above the footer on mobile. Leave empty for a placeholder. */
  image: string
  socials: SocialLink[]
  extra: { title: string; text: string }
}

export interface AppConfig {
  name: string
  navbar: {
    scrollThreshold: number
    menuThreshold: number
    desktopBreakpoint: number
    defaultTheme: string
    themes: Record<string, NavbarTheme>
    contact: NavItem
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
  navigation: NavItem[]
}

export const appConfig: AppConfig = {
  name: 'TrustFort',

  navbar: {
    scrollThreshold: 80,
    menuThreshold: 80,
    desktopBreakpoint: 1024,
    defaultTheme: 'light',
    contact: { label: 'Contact', to: '/contact' },
    menu: {
      background: '#111111',
      color: '#ffffff',
      image: '',
      socials: [
        { label: 'Instagram', href: 'https://www.instagram.com/' },
        { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
        { label: 'Behance', href: 'https://www.behance.net/' },
      ],
      extra: {
        title: 'Let’s work together',
        text: 'Replace this with a short introduction or call to action.',
      },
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

  navigation: [
    { label: 'About', to: '/about' },
    { label: 'Services', to: '/services' },
    { label: 'Work', to: '/works' },
    { label: 'Infrastructure', to: '/infrastructure' },
    { label: 'Clients', to: '/clients' },
    { label: 'Contact', to: '/contact' },
  ],
}
