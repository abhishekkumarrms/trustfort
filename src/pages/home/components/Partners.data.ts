import type { Partner } from './Partners'

/**
 * Client logos, in the order of the Figma clients section (web-design › node 13-174).
 * Add a client: one line below + a logo file `<id>.svg|png` in src/assets/partners/.
 * `size`: logo box in design px ([width, height] on the 1440px canvas); omit to use the default height.
 *
 * The logos in src/assets/partners/ were cut from the Figma export (clients_section.png) at 1x.
 * Replacing them with the original SVGs/2x PNGs (same file names) will make them sharper on retina screens.
 * Blinkit is in the design but only shown cut off at the edge there — add `blinkit.svg` and uncomment it.
 */
export const partners: Partner[] = [
  { id: 'up-government', name: 'Uttar Pradesh Government', size: [55, 55] },
  { id: 'ministry-of-education', name: 'Ministry of Education', size: [95, 46] },
  { id: 'namami-gange', name: 'Namami Gange', size: [59, 48] },
  { id: 'vivo', name: 'Vivo', size: [97, 30] },
  { id: 'acc', name: 'ACC', size: [80, 31] },
  { id: 'parryware', name: 'Parryware', size: [105, 28] },
  { id: 'zepto', name: 'Zepto', size: [67, 25] },
  { id: 'godrej-properties', name: 'Godrej Properties', size: [153, 36] },
  { id: 'valvoline', name: 'Valvoline', size: [169, 30] },
  { id: 'iia', name: 'Indian Industries Association', size: [52, 47] },
  { id: 'makemytrip', name: 'MakeMyTrip', size: [99, 36] },
  { id: 'lic', name: 'LIC', size: [82, 43] },
  { id: 'ncte', name: 'NCTE', size: [45, 45] },
  { id: 'ekart', name: 'Ekart', size: [90, 31] },
  { id: 'myntra', name: 'Myntra', size: [40, 41] },
  { id: 'flipkart', name: 'Flipkart', size: [134, 39] },
  // from the Clients page design (OpenPencil "Desktop - 63"), exported at 3x
  { id: 'oyo', name: 'OYO', size: [52, 52] },
  { id: 'tally', name: 'Tally', size: [100, 42] },
  { id: 'pharmeasy', name: 'PharmEasy', size: [92, 44] },
  // { id: 'blinkit', name: 'Blinkit', size: [100, 30] },
]
