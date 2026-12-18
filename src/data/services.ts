import type { MaskedImageSpec } from '@/components/figma/MaskedImage'
import { maskService, maskTilt, photoBooth, photoCollage1, photoCollage2, photoCollage4, photoCollage5 } from '@/assets/figma'

export interface ServicePill {
  label: string
  /** width in design px, as drawn */
  width: number
  dark?: boolean
  weight: 300 | 400
}

export interface Service {
  name: string
  headline: string[]
  /** headline box width in design px */
  headlineWidth: number
  description: string
  descriptionWidth: number
  capabilities: string[]
  image: MaskedImageSpec & { alt: string }
  related: ServicePill[]
}

const serviceMask = (x: number, y: number) => ({ src: maskService, x, y, w: 326.451, h: 343 })
const tiltMask = (x: number, y: number) => ({ src: maskTilt, x, y, w: 346.977, h: 343.831 })

const pills = (a: [string, number], b: [string, number], c: [string, number]): ServicePill[] => [
  { label: a[0], width: a[1], weight: 300 },
  { label: b[0], width: b[1], weight: 300, dark: true },
  { label: c[0], width: c[1], weight: 400 },
]

export const services: Service[] = [
  {
    name: 'Event Production & MICE',
    headline: ['Complex events, delivered as one connected experience.'],
    headlineWidth: 881,
    description:
      'End-to-end production for conferences, AGMs, corporate events, dealer meets, destination programmes and formal institutional gatherings.',
    descriptionWidth: 296,
    capabilities: [
      'Venue sourcing and coordination',
      'Registration and arrival management',
      'Stage, LED, sound, lighting and AV',
      'Travel, hospitality and protocol',
      'Activities, gala dinners and entertainment',
      'Show management and documentation',
    ],
    image: {
      alt: 'Exhibition pavilion',
      src: photoBooth, w: 377.617, h: 501.916,
      masks: [serviceMask(20.254, 148.737)],
    },
    related: pills(['IIA AGM Goa', 191], ['F26 Sales Conference', 193], ['Central Zonal Council', 189]),
  },
  {
    name: 'Exhibitions & Pavilions',
    headline: ['Spaces that make brands easier to see and remember.'],
    headlineWidth: 699,
    description:
      'Design, fabrication and management of pavilions, custom stalls and visitor environments—from spatial planning to installation and handover.',
    descriptionWidth: 314,
    capabilities: [
      'Stall and pavilion concepts',
      'Space planning and visitor flow',
      'Custom fabrication and displays',
      'Graphics, printing and branding',
      'Lighting, electrical and AV',
      'Installation, support and dismantling',
    ],
    image: {
      alt: 'Conference stage',
      src: photoCollage4, w: 344.618, h: 349.339,
      masks: [serviceMask(-1.574, 0.48)],
    },
    related: pills(['UP International Trade Show', 250], ['Invest UP', 136], ['International MSME', 189]),
  },
  {
    name: 'BTL & Brand Activations',
    headline: ['Brand engagement built for streets, stores and cities.'],
    headlineWidth: 820,
    description:
      'On-ground programmes that connect brands directly with customers, partners and communities through consistent execution and reporting.',
    descriptionWidth: 296,
    capabilities: [
      'Retail, mall and RWA activations',
      'Roadshows and rural outreach',
      'Sampling and demonstrations',
      'Promoter and field-team management',
      'Multi-city campaign rollouts',
      'Evidence and execution reporting',
    ],
    image: {
      alt: 'Exhibition stall',
      src: photoCollage1, w: 467.358, h: 365.075,
      masks: [serviceMask(82.23, 21.243), tiltMask(72.387, 21.243)],
    },
    related: pills(['Flipkart Campaign', 191], ['OYO Rollouts', 170], ['Blinkit Activations', 189]),
  },
  {
    name: 'Packaging Solutions',
    headline: ['Packaging that turns every delivery into a brand moment.'],
    headlineWidth: 758,
    description:
      'Custom packaging for campaigns, gifting, launches and event requirements—planned from artwork and prototyping through kitting and dispatch.',
    descriptionWidth: 351,
    capabilities: [
      'Packaging concepts and artwork',
      'Corporate and event kits',
      'Printing and premium finishing',
      'Product and gift packaging',
      'Assembly, labelling and kitting',
      'Bulk production and dispatch',
    ],
    image: {
      alt: 'Branded packaging boxes',
      src: photoCollage5, w: 452.409, h: 602.688,
      masks: [serviceMask(72.09, 189.127), tiltMask(61.371, 188.832)],
    },
    related: pills(['Corporate gifting', 191], ['Launch kits', 170], ['Delegate welcome kits', 203]),
  },
  {
    name: 'Merchandise & Promotional Products',
    headline: ['Useful products,', 'made unmistakably yours.'],
    headlineWidth: 722,
    description:
      'Branded products that extend visibility beyond an event or campaign, with controlled sourcing, sampling, quality, packaging and distribution.',
    descriptionWidth: 296,
    capabilities: [
      'Corporate gifts and merchandise',
      'Apparel, bags and accessories',
      'Awards and recognition products',
      'Drinkware and stationery',
      'Campaign giveaways',
      'Branding, QC and distribution',
    ],
    image: {
      alt: 'Branded merchandise display',
      src: photoCollage2, w: 402.054, h: 503.551,
      masks: [serviceMask(42.434, 55.161), tiltMask(32.258, 55.076)],
    },
    related: pills(['Employee kits', 191], ['Event giveaways', 170], ['Premium gifting', 189]),
  },
]
