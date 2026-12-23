import { ensure } from '@/cms/store'
import type { ContentKey } from '@/cms/types'
import { onPreloaderDone } from '@/lib/preloader'

/**
 * Every page's code, keyed by its path. The routes and the prefetcher share these loaders,
 * so a page fetched early is the exact module the router uses when you click.
 */
export const pages = {
  home: () => import('@/pages/home'),
  about: () => import('@/pages/about'),
  works: () => import('@/pages/works'),
  workFeed: () => import('@/pages/works/feed'),
  services: () => import('@/pages/services'),
  clients: () => import('@/pages/clients'),
  infrastructure: () => import('@/pages/infrastructure'),
  contact: () => import('@/pages/contact'),
  contactGuided: () => import('@/pages/contact/guided'),
  articles: () => import('@/pages/articles'),
  article: () => import('@/pages/articles/article'),
  policy: () => import('@/pages/policy'),
  notFound: () => import('@/pages/not-found'),
}

export type PageKey = keyof typeof pages

/** The content each page needs before it can be shown. */
export const content: Partial<Record<PageKey, ContentKey[]>> = {
  home: ['homepage'],
  about: ['pages/about'],
  works: ['pages/works', 'projects'],
  workFeed: ['projects'],
  services: ['pages/services'],
  clients: ['pages/clients'],
  infrastructure: ['pages/infrastructure'],
  contact: ['pages/contact', 'forms'],
  contactGuided: ['pages/contact', 'forms'],
  articles: ['pages/articles'],
}

const started = new Set<PageKey>()

function load(key: PageKey) {
  if (started.has(key)) return
  started.add(key)
  // a failed prefetch is harmless: the router simply loads the page again on click
  pages[key]().catch(() => started.delete(key))
}

/** Which page a site path belongs to. */
function keyFor(pathname: string): PageKey | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/') return 'home'
  if (path === '/about') return 'about'
  if (path === '/works') return 'works'
  if (path.startsWith('/works/')) return 'workFeed'
  if (path === '/services') return 'services'
  if (path === '/clients') return 'clients'
  if (path === '/infrastructure') return 'infrastructure'
  if (path === '/contact') return 'contact'
  if (path === '/contact/guided') return 'contactGuided'
  if (path === '/articles') return 'articles'
  if (path.startsWith('/articles/')) return 'article'
  if (path === '/privacy' || path === '/terms') return 'policy'
  return null
}

/** Starts fetching a page's code and content, e.g. when its link is hovered or focused. */
export function prefetchPath(pathname: string) {
  const key = keyFor(pathname)
  if (!key) return
  load(key)
  content[key]?.forEach(ensure)
}

// main pages first, in the order people tend to visit them
const order: PageKey[] = ['about', 'services', 'works', 'infrastructure', 'clients', 'contact', 'home', 'workFeed', 'contactGuided']

const idle = (fn: () => void) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2000 })
  else setTimeout(fn, 200)
}

let installed = false

/**
 * Call once at startup. After the first page has shown, the rest of the site downloads quietly
 * in the background, one page at a time; hovering or focusing any internal link jumps that page
 * to the front of the queue.
 */
export function installPagePrefetch() {
  if (installed || typeof window === 'undefined') return
  installed = true

  const linkTarget = (event: Event) => {
    const link = (event.target as Element | null)?.closest?.('a[href]')
    if (!(link instanceof HTMLAnchorElement) || link.origin !== window.location.origin) return
    prefetchPath(link.pathname)
  }
  document.addEventListener('pointerover', linkTarget, { passive: true })
  document.addEventListener('focusin', linkTarget)
  document.addEventListener('touchstart', linkTarget, { passive: true })

  // respect data-saver and very slow connections: then only hovered links are fetched
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '')) return

  onPreloaderDone(() => {
    window.setTimeout(() => {
      const queue = [...order]
      const next = () => {
        const key = queue.shift()
        if (!key) return
        if (started.has(key)) return next()
        started.add(key)
        pages[key]()
          .catch(() => started.delete(key))
          .finally(() => idle(next))
      }
      idle(next)
    }, 1500) // let the first page's intro animation play smoothly first
  })
}
