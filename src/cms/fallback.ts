import contactForms from '../../content/forms.json'
import seed from '../../content/seed.json'
import type { Client, Contents, Media, Project, ProjectCard } from './types'

/**
 * The content bundled with the site, in the same shape as the API. Loaded only when the API cannot be
 * reached. It is built from content/seed.json, which also fills a new database.
 */
const files = import.meta.glob<string>('../assets/{figma,services,work,featured,partners,hero,handover,infrastructure}/**/*.{png,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
})

const heroVideo: Media = {
  id: 'hero-video',
  kind: 'video',
  alt: '',
  width: 1920,
  height: 1080,
  url: '/video/hero-1080.mp4',
  poster: '/video/hero-poster.jpg',
  sources: [
    { url: '/video/hero-1080.webm', mime: 'video/webm', profile: 'desktop', width: 1920 },
    { url: '/video/hero-1080.mp4', mime: 'video/mp4', profile: 'desktop', width: 1920 },
    { url: '/video/hero-720.webm', mime: 'video/webm', profile: 'mobile', width: 1280 },
    { url: '/video/hero-720.mp4', mime: 'video/mp4', profile: 'mobile', width: 1280 },
  ],
}

function media(ref: string): Media | null {
  const key = ref.slice('asset:'.length)
  if (key === 'hero-video') return heroVideo
  const url = files[`../assets/${key}`]
  const alt = (seed.media as Record<string, { alt: string }>)[key]?.alt ?? ''
  return url ? { id: key, kind: 'image', alt, width: null, height: null, url, srcset: [] } : null
}

/** Copies a value, swapping every "asset:…" for its picture. */
function expand(value: unknown): unknown {
  if (typeof value === 'string') return value.startsWith('asset:') ? media(value) : value
  if (Array.isArray(value)) return value.map(expand)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, expand(v)]))
  return value
}

const projects = (): Project[] =>
  (expand(seed.projects) as (Omit<Project, 'id' | 'gallery'> & { gallery: { media: Media; alt: string }[] })[]).map((p) => ({
    ...p,
    id: p.slug,
    gallery: p.gallery.map((row) => ({ ...row.media, alt: row.alt || row.media.alt })),
  }))

const clients = (): Client[] =>
  (expand(seed.clients) as { name: string; website: string; industry: string; logo: Media; logo_alt: string; logo_width: number; logo_height: number }[]).map(
    (c) => ({
      id: c.name,
      name: c.name,
      website: c.website,
      industry: c.industry,
      logo: { ...c.logo, alt: c.logo_alt },
      size: [c.logo_width, c.logo_height],
    }),
  )

const services = () =>
  (expand(seed.services) as { name: string; description: string; home_image: Media; related: { title: string; image: Media | null; project: string | null }[] }[]).map((s) => ({
    id: s.name,
    ...s,
    related: s.related.map((r) => ({ ...r, id: r.title, project: r.project?.replace('project:', '') ?? null })),
  }))

/* Starting values the database adds on its own (backend/app/content/sections.py). */
const defaults: Record<string, object> = {
  hero: { position_x: 50, position_y: 50, playback_rate: 1, preset: 'original', brightness: 100, contrast: 100, saturation: 100, temperature: 0, exposure: 0, overlay: 100 },
  'client-logos': { show_heading: false, direction: 'left', speed: 70, gap: 72, logo_height: 36, show_desktop: true, show_mobile: true, pause_on_hover: false, infinite: true },
  'photo-carousel': { start_index: 0, duration_ms: 3500, transition: 'crossfade', transition_ms: 900, autoplay: true, manual: true },
}

function page(slug: string) {
  const source = (seed.pages as Record<string, Record<string, object>>)[slug]
  if (!source) return null
  const sections = Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, { ...(slug === 'home' ? defaults[key] : null), ...(expand(value) as object) }]),
  ) as Record<string, Record<string, unknown>>
  const out = { slug, path: slug === 'home' ? '/' : `/${slug}`, order: Object.keys(source).filter((k) => k !== 'seo'), sections }

  if (slug === 'home') {
    const all = clients()
    sections['client-logos'].logos = seed.pages.home['client-logos'].logos
      .map((row) => all.find((c) => `client:${c.name}` === row.client))
      .filter(Boolean)
    sections['featured-works'].projects = (projects() as ProjectCard[]).filter((p) => p.is_featured).slice(0, 5)
    sections.services.items = services().map((s) => ({ name: s.name, description: s.description, image: s.home_image }))
    sections.infrastructure.capabilities = seed.pages.infrastructure.capabilities.items
  }
  if (slug === 'about') {
    const wanted = seed.pages.about.highlights.project
    sections.highlights.project = projects().find((p) => `project:${p.slug}` === wanted) ?? null
    sections.highlights.testimonial = null
    sections.partner = seed.pages.home.partner
  }
  if (slug === 'services') return { ...out, services: services() }
  if (slug === 'clients') return { ...out, clients: clients() }
  return out
}

function site(): Contents['site'] {
  const { legal: _, ...settings } = seed.settings
  return {
    ...(expand(settings) as Omit<Contents['site'], 'navigation' | 'policies'>),
    navigation: { main: seed.navigation.main.items, footer: seed.navigation.footer.items },
    policies: [],
  }
}

export function fallback(key: string): unknown {
  if (key === 'site') return site()
  if (key === 'homepage') return page('home')
  if (key === 'projects') return { items: projects() }
  if (key === 'forms') return { items: contactForms.map((f) => ({ ...f, version: 0 })) }
  if (key.startsWith('pages/')) return page(key.slice('pages/'.length))
  return null
}
