import { partners } from '@/pages/home/components/Partners.data'
import type { Partner } from '@/pages/home/components/Partners'

export interface ClientGroup {
  id: string
  label: string
  /** partner ids from the home page's list (Partners.data.ts), in display order */
  ids: string[]
}

/**
 * The Clients page tabs (OpenPencil "Desktop - 63"). Each tab shows its clients in the same
 * marquee as the home page, using the same logos. To add a client, add it to Partners.data.ts
 * (with its logo in src/assets/partners/) and put its id in a group below.
 */
export const clientGroups: ClientGroup[] = [
  { id: 'ecommerce', label: 'E-commerce & q-commerce', ids: ['flipkart', 'myntra', 'ekart', 'zepto'] },
  {
    id: 'corporate',
    label: 'Corporate & consumer',
    // in the order of the design's two rows
    ids: ['oyo', 'acc', 'vivo', 'tally', 'godrej-properties', 'makemytrip', 'parryware', 'pharmeasy', 'valvoline'],
  },
  { id: 'institutions', label: 'Institutions & industry', ids: ['lic', 'iia', 'ncte'] },
  { id: 'public', label: 'Public programmes', ids: ['up-government', 'ministry-of-education', 'namami-gange'] },
]

/** the tab that is open when the page loads (as in the design) */
export const defaultGroup = 'corporate'

export const partnersFor = (group: ClientGroup): Partner[] =>
  group.ids.map((id) => partners.find((p) => p.id === id)).filter((p): p is Partner => Boolean(p))
