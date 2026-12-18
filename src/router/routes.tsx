import type { RouteObject } from 'react-router'
import { RootLayout } from '@/layouts/RootLayout'
import type { RouteHandle } from './types'
import { pages } from './prefetch'

/**
 * Route rules for the whole app.
 * Each page is lazy-loaded from its own folder via `index.ts`,
 * which exports the page as `Component`.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    HydrateFallback: () => null,
    children: [
      {
        index: true,
        lazy: pages.home,
        handle: { navbarTheme: 'dark', scrollThreshold: 800, hideFooterCta: true } satisfies RouteHandle,
      },
      {
        path: 'about',
        lazy: pages.about,
        // ends with the home page's full "One partner" + "Let's Start a Conversation" section
        handle: { navbarTheme: 'dark', scrollThreshold: 800, hideFooterCta: true } satisfies RouteHandle,
      },
      // the Work grid (Figma "Desktop - 62"); each card opens the feed below at that project
      { path: 'works', lazy: pages.works },
      {
        path: 'works/:slug',
        lazy: pages.workFeed,
        // an endless feed: the closing CTA would never be reached
        handle: { hideFooterCta: true } satisfies RouteHandle,
      },
      { path: 'services', lazy: pages.services },
      { path: 'clients', lazy: pages.clients },
      {
        path: 'infrastructure',
        lazy: pages.infrastructure,
        // opens on a dark hero and ends with its own CTA
        handle: { navbarTheme: 'dark', scrollThreshold: 800, hideFooterCta: true } satisfies RouteHandle,
      },
      {
        path: 'contact',
        lazy: pages.contact,
      },
      {
        // the same three paths asked one question at a time
        path: 'contact/guided',
        lazy: pages.contactGuided,
        handle: { hideFooterCta: true } satisfies RouteHandle,
      },
      { path: '*', lazy: pages.notFound },
    ],
  },
]
