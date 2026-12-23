export interface ResourceInfo {
  singular: string
  plural: string
  publishable: boolean
  sortable: boolean
  /** The page whose text sits around this list on the website. */
  page?: string
  area: 'articles' | 'catalog' | 'taxonomy'
}

export const RESOURCES: Record<string, ResourceInfo> = {
  articles: { singular: 'article', plural: 'Articles', publishable: true, sortable: false, page: 'articles', area: 'articles' },
  projects: { singular: 'project', plural: 'Works', publishable: true, sortable: true, page: 'works', area: 'catalog' },
  services: { singular: 'service', plural: 'Services', publishable: true, sortable: true, page: 'services', area: 'catalog' },
  clients: { singular: 'client', plural: 'Clients', publishable: true, sortable: true, page: 'clients', area: 'catalog' },
  testimonials: { singular: 'testimonial', plural: 'Testimonials', publishable: true, sortable: true, area: 'catalog' },
  categories: { singular: 'category', plural: 'Categories', publishable: false, sortable: false, area: 'taxonomy' },
  tags: { singular: 'tag', plural: 'Tags', publishable: false, sortable: false, area: 'taxonomy' },
  authors: { singular: 'author', plural: 'Authors', publishable: false, sortable: false, area: 'taxonomy' },
}
