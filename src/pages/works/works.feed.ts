/**
 * The Work feed — one project after another, looping for as long as the visitor scrolls.
 *
 * The first project is the real case study from the Figma frame "Desktop - 44".
 * The others are PLACEHOLDERS built from photos already in the site (the home page's Featured Works
 * tiles): replace their copy and photos with real projects, and add more entries as they come in.
 * Every project needs a hero photo and four collage photos.
 */
import zonalHero from '@/assets/work/zonal-council/hero.jpg'
import zonal1 from '@/assets/work/zonal-council/01.jpg'
import zonal2 from '@/assets/work/zonal-council/02.jpg'
import zonal3 from '@/assets/work/zonal-council/03.jpg'
import zonal4 from '@/assets/work/zonal-council/04.jpg'
import featured1 from '@/assets/featured/01.png'
import featured2 from '@/assets/featured/02.png'
import featured3 from '@/assets/featured/03.png'
import featured4 from '@/assets/featured/04.png'
import featured5 from '@/assets/featured/05.png'
import {
  photoBooth,
  photoCeremony,
  photoCollage1,
  photoCollage2,
  photoCollage4,
  photoCollage5,
  photoConference,
  photoFestival,
  photoFestivalWork,
  photoTestimonial,
  photoWorkFeature,
  stagePerformer,
} from '@/assets/figma'

export interface Photo {
  src: string
  alt: string
}

export interface FeedProject {
  id: string
  /** small red line above the title, e.g. "VARANASI . 24 JUNE 2025" */
  meta: string
  /** the title, with \n where it should break on wide screens */
  title: string
  summary: string
  /** the longer paragraph beside the meta line */
  story: string[]
  client?: string
  location?: string
  /** shown on the hero once it has grown to full size */
  category: string
  hero: Photo
  /** CSS object-position for the hero crop */
  heroFocus?: string
  collage: [Photo, Photo, Photo, Photo]
}

export const feed: FeedProject[] = [
  {
    id: 'central-zonal-council',
    meta: 'VARANASI . 24 JUNE 2025',
    title: '25th Meeting of\nthe Central Zonal Council',
    summary:
      'Protocol-sensitive venue production, compliant branding, conference systems and coordinated logistics for a senior inter-state governance forum.',
    story: [
      'TrustFort managed the event experience and execution for the 25th Meeting of the Central Zonal Council, bringing together senior government officials and representatives for an important institutional meeting.',
      'From event planning and production to venue setup, branding, stage design, and on-ground coordination, every detail was executed with precision to create a professional and seamless event experience.',
    ],
    client: 'Government of Uttar Pradesh',
    location: 'Location : Lucknow',
    category: 'Government · MICE',
    hero: { src: zonalHero, alt: 'Dignitaries exchanging a gift basket on stage at the Central Zonal Council' },
    heroFocus: '50% 100%',
    collage: [
      { src: zonal1, alt: 'Delegates seated at the council meeting' },
      { src: zonal2, alt: 'Exhibition booths set up at the venue' },
      { src: zonal3, alt: 'The council hall laid out for the meeting' },
      { src: zonal4, alt: 'Officials gathered at the venue' },
    ],
  },
  // ---------- PLACEHOLDERS: replace with real projects ----------
  {
    id: 'open-air-festival',
    meta: 'LIVE EVENTS . FESTIVAL',
    title: 'Open-air festival\nmain stage',
    summary: 'Stage build, show lighting, pyrotechnics and crowd flow for a large outdoor festival audience.',
    story: [
      'TrustFort designed and built the main stage, coordinating structure, lighting, sound and pyrotechnics into one show.',
      'Crowd flow, safety and on-ground teams were planned alongside production, so the audience moved easily from gates to stage.',
    ],
    category: 'Live Events',
    hero: { src: featured1, alt: 'Stage with fireworks and a crowd at an outdoor festival' },
    collage: [
      { src: photoFestivalWork, alt: 'Fireworks over the festival stage' },
      { src: photoFestival, alt: 'The festival crowd at night' },
      { src: stagePerformer, alt: 'A performer on stage' },
      { src: photoCollage1, alt: 'Festival production detail' },
    ],
  },
  {
    id: 'government-summit',
    meta: 'MICE . GOVERNMENT',
    title: 'International\ngovernment summit',
    summary: 'Protocol, seating, audio-visual systems and delegate management for an international summit.',
    story: [
      'TrustFort planned the summit around protocol: seating, movement and stage management for every delegation.',
      'Conference systems, interpretation and branding were installed and run on site, with one team coordinating every session.',
    ],
    category: 'MICE · Government',
    hero: { src: featured2, alt: 'Dignitaries seated at an international government summit' },
    collage: [
      { src: photoConference, alt: 'Delegates seated at the summit' },
      { src: photoCeremony, alt: 'A ceremony during the summit' },
      { src: photoCollage2, alt: 'Summit hall detail' },
      { src: photoTestimonial, alt: 'Guests at the summit' },
    ],
  },
  {
    id: 'concert-stage',
    meta: 'CONCERTS . LIVE PRODUCTION',
    title: 'Large-format\nconcert stage',
    summary: 'Staging, sound, LED screens and show calling for a large-format live concert.',
    story: [
      'TrustFort delivered the concert end to end: stage and LED design, sound, lighting and the show running order.',
      'Rehearsals, artist logistics and show calling were run by one production team from load-in to load-out.',
    ],
    category: 'Concerts',
    hero: { src: featured3, alt: 'Band performing on a large concert stage' },
    collage: [
      { src: photoWorkFeature, alt: 'A band performing under show lighting' },
      { src: stagePerformer, alt: 'A performer on stage' },
      { src: photoFestival, alt: 'The concert crowd' },
      { src: photoCollage5, alt: 'Concert production detail' },
    ],
  },
  {
    id: 'exhibition-stage',
    meta: 'EXHIBITIONS . BRAND STAGE',
    title: 'Branded\nexhibition stage',
    summary: 'Design, fabrication and on-site management for a branded exhibition stage.',
    story: [
      'TrustFort designed the stage and pavilion around the brand, then fabricated and installed it on site.',
      'Screens, lighting and visitor flow were planned together, with the team managing the space through the exhibition.',
    ],
    category: 'Exhibitions',
    hero: { src: featured4, alt: 'Branded exhibition stage with large screens' },
    collage: [
      { src: photoBooth, alt: 'A branded event backdrop' },
      { src: photoCollage4, alt: 'The exhibition pavilion' },
      { src: photoCollage2, alt: 'Exhibition detail' },
      { src: photoCeremony, alt: 'Guests at the exhibition' },
    ],
  },
  {
    id: 'corporate-evening',
    meta: 'CORPORATE . HOSPITALITY',
    title: 'Corporate\ncelebration evening',
    summary: 'Guest experience, décor and hospitality for a corporate celebration evening.',
    story: [
      'TrustFort shaped the evening around the guests: arrival, décor, entertainment and hospitality as one experience.',
      'Every vendor and timing was coordinated by a single team, so the hosts could spend the evening with their guests.',
    ],
    category: 'Corporate',
    hero: { src: featured5, alt: 'Group of guests smiling at a corporate event' },
    collage: [
      { src: photoTestimonial, alt: 'Guests at the evening' },
      { src: photoCollage1, alt: 'Décor detail' },
      { src: photoCeremony, alt: 'A moment during the evening' },
      { src: photoCollage5, alt: 'The venue set for the evening' },
    ],
  },
]
