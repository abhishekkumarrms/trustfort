import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { peek, useContent } from './store'
import type { ContentKey, Contents, Media, Seo, Site } from './types'
import { oneLine } from './ui'

interface Meta {
  title: string
  description?: string
  image?: Media | null
  noindex?: boolean
  missing?: boolean
}

const pageKeys: Record<string, ContentKey> = {
  '/': 'homepage',
  '/about': 'pages/about',
  '/services': 'pages/services',
  '/works': 'pages/works',
  '/infrastructure': 'pages/infrastructure',
  '/clients': 'pages/clients',
  '/contact': 'pages/contact',
  '/articles': 'pages/articles',
}

/** The same rules as page_meta in backend/app/services/payloads.py, which serves visitors' first request. */
function metaFor(path: string, site: Site): Meta {
  const named = (title: string) => `${title} | ${site.general.site_name}`
  const ready = <K extends ContentKey>(key: K): Contents[K] | null => {
    const state = peek(key)
    return state?.status === 'ready' ? state.data : null
  }
  const key = pageKeys[path]
  if (key) {
    const seo = (ready(key) as { sections?: { seo?: Seo } } | null)?.sections?.seo
    return { title: seo?.title || site.seo.title, description: seo?.description, image: seo?.og_image, noindex: seo?.noindex }
  }
  if (path === '/contact/guided') return { title: named('Contact') }
  const [, folder, slug] = path.split('/')
  if (folder === 'works' && slug) {
    const project = ready('projects')?.items.find((p) => p.slug === slug)
    if (project) return { title: named(oneLine(project.title)), description: project.summary.slice(0, 180), image: project.hero }
  }
  if (folder === 'articles' && slug) {
    const article = ready(`articles/${slug}`)
    if (article)
      return { title: article.seo.title || named(article.title), description: article.seo.description || article.excerpt, image: article.seo.og_image ?? article.cover }
  }
  if (path === '/privacy' || path === '/terms') {
    const policy = ready(`policies/${folder}`)
    if (policy) return { title: named(policy.title) }
  }
  return { title: named('Page not found'), noindex: true, missing: true }
}

function set(selector: string, attribute: string, value: string | null, create: () => HTMLElement) {
  const found = document.head.querySelector<HTMLElement>(selector)
  if (value === null) return found?.remove()
  const el = found ?? document.head.appendChild(create())
  el.setAttribute(attribute, value)
}

const make = (tag: string, attributes: Record<string, string>) => () => {
  const el = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value)
  return el
}

/** Keeps the title and tags right while moving between pages. Crawlers get theirs from functions/_middleware.js. */
export function Head() {
  const site = useContent('site')
  const path = useLocation().pathname.replace(/\/+$/, '') || '/'

  useEffect(() => {
    const meta = metaFor(path, site)
    const description = meta.description || site.seo.description
    const canonical = meta.missing ? null : site.seo.canonical_url.replace(/\/+$/, '') + (path === '/contact/guided' ? '/contact' : path === '/' ? '/' : path)
    const image = meta.image ?? site.seo.og_image
    document.title = meta.title
    set('meta[name="description"]', 'content', description, make('meta', { name: 'description' }))
    set('meta[name="robots"]', 'content', meta.noindex || !site.seo.allow_indexing ? 'noindex' : null, make('meta', { name: 'robots' }))
    set('link[rel="canonical"]', 'href', canonical, make('link', { rel: 'canonical' }))
    set('meta[property="og:title"]', 'content', meta.title, make('meta', { property: 'og:title' }))
    set('meta[property="og:description"]', 'content', description, make('meta', { property: 'og:description' }))
    if (canonical) set('meta[property="og:url"]', 'content', canonical, make('meta', { property: 'og:url' }))
    if (image) set('meta[property="og:image"]', 'content', image.url, make('meta', { property: 'og:image' }))
  }, [path, site])

  useEffect(() => {
    const icon = site.branding.favicon
    if (!icon) return
    const link = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]')
    link?.removeAttribute('type')
    if (link) link.href = icon.url
  }, [site])

  return null
}
