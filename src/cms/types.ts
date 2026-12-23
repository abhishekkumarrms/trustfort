import type { RelatedItem } from '@/shared/related/RelatedWork'
import type { FormConfig } from '@/shared/forms/logic'

/** What the public API returns. The bundled fallback (fallback.ts) has the same shape. */

export interface Media {
  id: string
  kind: 'image' | 'video'
  alt: string
  width: number | null
  height: number | null
  url: string
  srcset?: { url: string; width: number }[]
  /** video only */
  poster?: string | null
  sources?: { url: string; mime: string; profile: 'desktop' | 'mobile'; width: number | null }[]
}

export interface Crop {
  zoom: number
  x: number
  y: number
}

export interface LinkItem {
  label: string
  url: string
}

export interface Site {
  general: {
    site_name: string
    email: string
    phone: string
    whatsapp: string
    hours: string
    addresses: { label: string; lines: string; in_footer: boolean }[]
    figures: { value: number; label: string }[]
  }
  branding: { logo: Media | null; footer_logo: Media | null; favicon: Media | null }
  footer: { text: string; copyright: string }
  social: { links: LinkItem[] }
  cta: {
    heading: string
    button_label: string
    button_link: string
    photo: Media | null
    closing_title: string
    closing_text: string
    menu_title: string
    menu_text: string
  }
  seo: { title: string; description: string; og_image: Media | null; canonical_url: string; allow_indexing: boolean }
  navigation: Record<string, LinkItem[] | undefined>
  policies: LinkItem[]
}

export interface Seo {
  title: string
  description: string
  og_image: Media | null
  noindex: boolean
}

export interface PageContent<S> {
  slug: string
  path: string
  /** Visible sections, top to bottom. */
  order: string[]
  /** A hidden or unpublished section is missing. */
  sections: Partial<S> & { seo?: Seo }
}

export interface HeroContent {
  heading: string
  subheading: string
  cta_label: string
  cta_link: string
  link_label: string
  link_url: string
  video: Media | null
  poster: Media | null
  mobile_video: Media | null
  mobile_poster: Media | null
  position_x: number
  position_y: number
  playback_rate: number
  preset: string
  brightness: number
  contrast: number
  saturation: number
  temperature: number
  exposure: number
  overlay: number
}

export interface Client {
  id: string
  name: string
  website: string
  industry: string
  logo: Media | null
  size: [number, number] | null
}

export interface LogoStripContent {
  heading: string
  show_heading: boolean
  direction: 'left' | 'right'
  speed: number
  gap: number
  logo_height: number
  show_desktop: boolean
  show_mobile: boolean
  pause_on_hover: boolean
  infinite: boolean
  logos: Client[]
}

export interface CarouselContent {
  heading: string
  text: string
  images: { image: Media | null; alt: string }[]
  start_index: number
  duration_ms: number
  transition: 'fade' | 'crossfade' | 'slide-left' | 'slide-right'
  transition_ms: number
  autoplay: boolean
  manual: boolean
}

export interface ProjectCard {
  id: string
  title: string
  slug: string
  eyebrow: string
  category: string
  card_text: string
  cover: Media | null
  cover_crop: Crop | null
  hero: Media | null
  hero_crop: Crop | null
  is_featured: boolean
}

export interface Project extends ProjectCard {
  summary: string
  story: string
  client_name: string
  location: string
  gallery: Media[]
}

export interface Service {
  id: string
  name: string
  slug: string
  headline: string
  description: string
  features: string[]
  related: RelatedItem[]
  image: Media | null
  image_crop: Crop | null
  home_image: Media | null
}

export interface PartnerContent {
  heading: string
  tagline: string
  text: string
}

export interface Capability {
  name: string
  text: string
  note: string
}

export interface HomeSections {
  hero: HeroContent
  about: { eyebrow: string; heading: string; text: string; link_label: string; link_url: string; show_figures: boolean }
  'client-logos': LogoStripContent
  'photo-carousel': CarouselContent
  'featured-works': { heading: string; tagline: string; link_label: string; projects: ProjectCard[] }
  services: { heading: string; tagline: string; items: { name: string; description: string; image: Media | null }[] }
  infrastructure: {
    heading: string
    tagline: string
    text: string
    image: Media | null
    highlights: string[]
    cta_label: string
    cta_link: string
    delivery_title: string
    delivery_text: string
    capabilities: Capability[]
  }
  partner: PartnerContent
}

export interface IntroContent {
  heading: string
  text: string
}

export interface Testimonial {
  quote: string
  name: string
  designation: string
  company: string
  photo: Media | null
}

export interface AboutSections {
  opening: IntroContent
  photos: { cards: { image: Media | null; caption: string }[] }
  story: { since_label: string; year: string; heading: string; text: string; mission: string; vision: string }
  highlights: {
    heading: string
    text: string
    photo: Media | null
    statement_title: string
    statement_text: string
    project: ProjectCard | null
    project_image: Media | null
    rating: string
    customers: string
    customers_label: string
    reach_text: string
    quote_photo: Media | null
    testimonial: Testimonial | null
  }
  partner: PartnerContent
}

interface TwoTone {
  title: string
  title_muted: string
}
interface TitleText {
  name: string
  text: string
}

export interface InfrastructureSections {
  hero: { eyebrow: string; heading: string; text: string; proof: string }
  stages: { items: string[] }
  stations: TwoTone & { items: TitleText[] }
  capabilities: TwoTone & { text: string; items: Capability[] }
  handoffs: TwoTone & { text: string; labels: string[]; result: string }
  'run-sheet': TwoTone & { items: TitleText[] }
  proof: TwoTone & {
    image: Media | null
    caption: string
    items: { title: string; meta: string; count: string; detail: string }[]
    also: string
    link_label: string
  }
  cta: { title: string; whatsapp_label: string }
}

export interface ArticleCard {
  id: string
  title: string
  subtitle: string
  slug: string
  excerpt: string
  cover: Media | null
  reading_minutes: number
  published_at: string | null
  updated_at: string
  category: { name: string; slug: string } | null
  tags: { name: string; slug: string }[]
  author: { name: string; role: string; bio: string; photo: Media | null } | null
}

export interface Article extends ArticleCard {
  body: string
  seo: { title: string; description: string; og_image: Media | null }
}

export interface ArticleList {
  items: ArticleCard[]
  page: number
  pages: number
  total: number
  categories: { name: string; slug: string }[]
}

/** Each address under /api/v1/public and what it returns. */
export interface Contents {
  site: Site
  homepage: PageContent<HomeSections>
  'pages/about': PageContent<AboutSections>
  'pages/services': PageContent<{ intro: IntroContent }> & { services: Service[] }
  'pages/works': PageContent<{ intro: IntroContent; feature: { image: Media | null } }>
  'pages/infrastructure': PageContent<InfrastructureSections>
  'pages/clients': PageContent<{ intro: IntroContent; industries: { items: string[] } }> & { clients: Client[] }
  'pages/contact': PageContent<{ intro: IntroContent; guided: { question: string; hint: string } }>
  'pages/articles': PageContent<{ intro: IntroContent }>
  projects: { items: Project[] }
  forms: { items: FormConfig[] }
  redirects: { items: { from: string; to: string; permanent: boolean }[] }
  [articles: `articles?${string}`]: ArticleList
  [article: `articles/${string}`]: Article
  [policy: `policies/${string}`]: { title: string; body: string }
}
export type ContentKey = keyof Contents
