import { redirect, type LoaderFunctionArgs, type RouteObject } from 'react-router'
import { articleListKey } from '@/cms/keys'
import { ensure, peek } from '@/cms/store'
import type { ContentKey } from '@/cms/types'
import { RootLayout } from '@/layouts/RootLayout'
import { FirstLoad } from './FirstLoad'
import type { RouteHandle } from './types'
import { content, pages, type PageKey } from './prefetch'

/** A page's code, with its content loaded alongside. The content is kept in src/cms/store.ts. */
const page = (key: PageKey) => ({
  lazy: pages[key],
  loader: async () => {
    await Promise.all((content[key] ?? []).map(ensure))
    return null
  },
})

/** An address that no longer exists may have moved (Settings → Redirects). */
async function findRedirect(request: Request) {
  await ensure('redirects')
  const rows = peek('redirects')
  const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/'
  const row = rows?.status === 'ready' && rows.data.items.find((r) => r.from === path)
  if (row) throw redirect(row.to)
  return null
}

const single = (key: (slug: string) => ContentKey) =>
  async ({ params, request }: LoaderFunctionArgs) => {
    const wanted = key(params.slug ?? '')
    await ensure(wanted)
    return peek(wanted)?.status === 'missing' ? findRedirect(request) : null
  }

/**
 * Route rules for the whole app.
 * Each page is lazy-loaded from its own folder via `index.ts`,
 * which exports the page as `Component`.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    HydrateFallback: FirstLoad,
    loader: async () => {
      await ensure('site')
      return null
    },
    // site-wide content is loaded once
    shouldRevalidate: () => false,
    children: [
      {
        index: true,
        ...page('home'),
        handle: { navbarTheme: 'dark', scrollThreshold: 800, hideFooterCta: true } satisfies RouteHandle,
      },
      {
        path: 'about',
        ...page('about'),
        // ends with the home page's full "One partner" + "Let's Start a Conversation" section
        handle: { navbarTheme: 'dark', scrollThreshold: 800, hideFooterCta: true } satisfies RouteHandle,
      },
      // the Work grid (Figma "Desktop - 62"); each card opens the feed below at that project
      { path: 'works', ...page('works') },
      {
        path: 'works/:slug',
        lazy: pages.workFeed,
        loader: async ({ params, request }) => {
          await ensure('projects')
          const projects = peek('projects')
          const known = projects?.status === 'ready' && projects.data.items.some((p) => p.slug === params.slug)
          return known ? null : findRedirect(request)
        },
        // an endless feed: the closing CTA would never be reached
        handle: { hideFooterCta: true } satisfies RouteHandle,
      },
      { path: 'services', ...page('services') },
      { path: 'clients', ...page('clients') },
      {
        path: 'infrastructure',
        ...page('infrastructure'),
        // opens on a dark hero and ends with its own CTA
        handle: { navbarTheme: 'dark', scrollThreshold: 800, hideFooterCta: true } satisfies RouteHandle,
      },
      {
        path: 'contact',
        ...page('contact'),
      },
      {
        // the same three paths asked one question at a time
        path: 'contact/guided',
        ...page('contactGuided'),
        handle: { hideFooterCta: true } satisfies RouteHandle,
      },
      {
        path: 'articles',
        lazy: pages.articles,
        loader: async ({ request }) => {
          await Promise.all([ensure('pages/articles'), ensure(articleListKey(new URL(request.url).searchParams))])
          return null
        },
      },
      { path: 'articles/:slug', lazy: pages.article, loader: single((slug) => `articles/${slug}`) },
      { path: 'privacy', lazy: pages.policy, loader: single(() => 'policies/privacy') },
      { path: 'terms', lazy: pages.policy, loader: single(() => 'policies/terms') },
      { path: '*', lazy: pages.notFound, loader: ({ request }) => findRedirect(request) },
    ],
  },
]
