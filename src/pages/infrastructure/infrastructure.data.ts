/** Copy and drawings for the Infrastructure page. Only facts from the TrustFort brief are used. */

export interface Station {
  id: string
  name: string
  line: string
  /** outlines that draw themselves (viewBox 0 0 400 400) */
  paths: string[]
  /** secondary hairlines (bleed, guides) that fade in instead of drawing */
  faint?: string[]
  label?: { x: number; y: number; text: string }
}

const sheet = 'M80 50 H320 V350 H80 Z'

export const stations: Station[] = [
  {
    id: 'pre-press',
    name: 'Pre-press',
    line: 'Artwork checked, sized and prepared for output.',
    paths: [sheet, 'M64 50 H44 M80 34 V14', 'M336 50 H356 M320 34 V14', 'M64 350 H44 M80 366 V386', 'M336 350 H356 M320 366 V386'],
    faint: ['M92 62 H308 V338 H92 Z', 'M200 50 V350 M80 200 H320'],
  },
  {
    id: 'printing',
    name: 'Large-format printing',
    line: 'Graphics, backdrops and signage printed in-house.',
    paths: [sheet, ...Array.from({ length: 9 }, (_, i) => `M100 ${90 + i * 28} H${300 - (i % 3) * 34}`)],
  },
  {
    id: 'cutting',
    name: 'CNC & laser cutting',
    line: 'Panels, letters and profiles cut to the drawing.',
    paths: ['M100 100 H300 V160 H230 V320 H170 V160 H100 Z', 'M40 70 L100 100', 'M34 70 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0'],
    faint: ['M70 340 H330', 'M70 332 V348 M330 332 V348'],
  },
  {
    id: 'fabrication',
    name: 'Fabrication',
    line: 'Structures, sets, stages and custom builds.',
    paths: [
      'M50 150 H350 V210 H50 Z',
      'M50 210 L90 150 L130 210 L170 150 L210 210 L250 150 L290 210 L330 150',
      'M110 210 V340 M290 210 V340',
      'M80 340 H140 M260 340 H320',
    ],
  },
  {
    id: 'finishing',
    name: 'Finishing',
    line: 'Surfaces and edges brought to show standard.',
    paths: ['M60 340 V150 A90 90 0 0 1 150 60 H340 V340 Z', 'M150 150 L86 86', 'M60 380 H150 M60 372 V388 M150 372 V388'],
    label: { x: 112, y: 134, text: 'R' },
  },
  {
    id: 'kitting',
    name: 'Kitting',
    line: 'Every element packed, labelled and counted against the plan.',
    paths: ['M200 90 L290 135 L200 180 L110 135 Z', 'M110 135 V245 L200 290 V180', 'M200 290 L290 245 V135', 'M155 112 L245 157', 'M226 218 L266 198 V226 L226 246 Z'],
  },
  {
    id: 'dispatch',
    name: 'Multi-location dispatch',
    line: 'One venue or many, across India.',
    paths: [
      'M70 200 Q200 80 330 80',
      'M70 200 Q200 200 340 200',
      'M70 200 Q200 320 330 320',
      'M62 200 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0',
      'M324 80 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0',
      'M334 200 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0',
      'M324 320 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0',
    ],
  },
  {
    id: 'installation',
    name: 'Installation',
    line: 'Built on site by our own team, then handed over.',
    paths: [
      'M60 330 H340 V300 H60 Z',
      'M90 300 V110 M310 300 V110',
      'M70 110 H330 V80 H70 Z',
      'M30 80 V330 M24 80 H36 M24 330 H36',
      'M370 80 V330 M364 80 H376 M364 330 H376',
    ],
    faint: ['M40 200 H360'],
  },
]

export const capabilities = [
  { title: 'Creative & Design', text: 'Concepts, artwork, spatial design and production specifications.' },
  { title: 'Printing & Fabrication', text: 'Graphics, signage, structures, sets and custom builds.' },
  {
    title: 'Technical Production',
    text: 'LED, sound, lighting, AV systems and live show control.',
    tag: 'P2 LED at F26 Sales Conference, Lucknow',
  },
  { title: 'Event Operations', text: 'Registration, protocol, hospitality and on-ground management.' },
  { title: 'Logistics & Distribution', text: 'Procurement, kitting, transport, warehousing and dispatch.' },
  { title: 'Content & Documentation', text: 'Photography, films, social content and execution reporting.' },
]

export const handoffLabels = ['Design', 'Print', 'Fabrication', 'Technical', 'Operations', 'Logistics']

export const cues = [
  { cue: 'CUE 01', stage: 'Understand', action: 'Brief, audience, venue and constraints.' },
  { cue: 'CUE 02', stage: 'Conceptualise', action: 'Concepts, artwork and spatial design.' },
  { cue: 'CUE 03', stage: 'Plan', action: 'Production specs, schedules and logistics.' },
  { cue: 'CUE 04', stage: 'Produce', action: 'Printed, cut, fabricated and finished in-house.' },
  { cue: 'CUE 05', stage: 'Deliver', action: 'Kitted, dispatched, installed and run on ground.' },
  { cue: 'CUE 06', stage: 'Document', action: 'Photography, films and execution reporting.' },
]

export const proofRows = [
  { title: 'F26 Sales Conference', meta: 'Lucknow · 2025', count: '650+', detail: ' participants · custom stage · P2 LED' },
  { title: 'Invest UP Pavilion', meta: 'UPITS, Greater Noida', detail: 'Exhibition design and fabrication' },
  { title: 'Central Zonal Council meeting', meta: 'Varanasi · 2025', detail: 'Protocol and conference systems' },
]
