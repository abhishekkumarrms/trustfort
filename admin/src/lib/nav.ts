export interface NavItem {
  label: string
  href: string
  needs: string[]
  badge?: 'new_enquiries'
}

export const NAV: { title: string; items: NavItem[] }[] = [
  { title: '', items: [{ label: 'Dashboard', href: '/', needs: [] }] },
  {
    title: 'Website',
    items: [
      { label: 'Homepage', href: '/pages/home', needs: ['pages.edit'] },
      { label: 'About', href: '/pages/about', needs: ['pages.edit'] },
      { label: 'Services', href: '/content/services', needs: ['catalog.edit'] },
      { label: 'Related work', href: '/content/services/related-work', needs: ['catalog.edit', 'catalog.publish'] },
      { label: 'Works', href: '/content/projects', needs: ['catalog.edit'] },
      { label: 'Infrastructure', href: '/pages/infrastructure', needs: ['pages.edit'] },
      { label: 'Clients', href: '/content/clients', needs: ['catalog.edit'] },
      { label: 'Testimonials', href: '/content/testimonials', needs: ['catalog.edit'] },
      { label: 'Contact', href: '/pages/contact', needs: ['pages.edit'] },
    ],
  },
  {
    title: 'Content',
    items: [
      { label: 'Articles', href: '/content/articles', needs: ['articles.write', 'articles.edit'] },
      { label: 'Categories', href: '/content/categories', needs: ['taxonomy.edit'] },
      { label: 'Tags', href: '/content/tags', needs: ['taxonomy.edit'] },
      { label: 'Authors', href: '/content/authors', needs: ['taxonomy.edit'] },
    ],
  },
  {
    title: 'Media',
    items: [
      { label: 'Images', href: '/media/image', needs: ['media.upload'] },
      { label: 'Videos', href: '/media/video', needs: ['media.upload'] },
      { label: 'Documents', href: '/media/document', needs: ['media.upload'] },
    ],
  },
  {
    title: 'Enquiries',
    items: [
      { label: 'Projects', href: '/enquiries/project', needs: ['enquiries.manage'] },
      { label: 'Vendors', href: '/enquiries/vendor', needs: ['enquiries.manage'] },
      { label: 'Careers', href: '/enquiries/career', needs: ['enquiries.manage'] },
      { label: 'All enquiries', href: '/enquiries/all', needs: ['enquiries.manage'] },
      { label: 'Form Builder', href: '/forms', needs: ['forms.edit', 'forms.publish'] },
    ],
  },
  {
    title: 'Website settings',
    items: [
      { label: 'General', href: '/settings/general', needs: ['settings.manage'] },
      { label: 'Branding', href: '/settings/branding', needs: ['settings.manage'] },
      { label: 'Navigation', href: '/settings/navigation', needs: ['settings.manage'] },
      { label: 'Footer', href: '/settings/footer', needs: ['settings.manage'] },
      { label: 'Call to action', href: '/settings/cta', needs: ['settings.manage'] },
      { label: 'Social links', href: '/settings/social', needs: ['settings.manage'] },
      { label: 'SEO', href: '/settings/seo', needs: ['settings.manage'] },
      { label: 'Policies', href: '/settings/legal', needs: ['settings.manage'] },
      { label: 'Redirects', href: '/settings/redirects', needs: ['settings.manage'] },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Users', href: '/users', needs: ['users.manage'] },
      { label: 'Roles', href: '/roles', needs: ['users.manage'] },
      { label: 'Activity', href: '/logs', needs: ['logs.view'] },
    ],
  },
]
