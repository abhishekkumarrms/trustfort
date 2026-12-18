export interface Work {
  slug: string
  title: string
  category: string
  description: string
}

export const works: Work[] = [
  {
    slug: 'sample-campaign',
    title: 'Sample Campaign',
    category: 'Branding',
    description: 'Replace this with a real project description.',
  },
  {
    slug: 'sample-film',
    title: 'Sample Film',
    category: 'Production',
    description: 'Replace this with a real project description.',
  },
  {
    slug: 'sample-event',
    title: 'Sample Event',
    category: 'Events',
    description: 'Replace this with a real project description.',
  },
]

export function findWork(slug: string | undefined) {
  return works.find((work) => work.slug === slug)
}
