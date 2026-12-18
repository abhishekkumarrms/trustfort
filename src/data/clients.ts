export interface Client {
  /** Client name shown on the card. */
  name: string
  /** Optional short line of copy shown under the name. */
  tagline?: string
  /** Optional logo URL (e.g. '/clients/acme.svg'). The name is shown when omitted. Prefer a light logo on a transparent background — cards are dark. */
  logo?: string
}

/** Replace these with real clients: name, short text and optionally a logo. */
export const clients: Client[] = [
  { name: 'Client One', tagline: 'Brand activation' },
  { name: 'Client Two', tagline: 'Experiential campaign' },
  { name: 'Client Three', tagline: 'Event production' },
  { name: 'Client Four', tagline: 'Exhibition design' },
  { name: 'Client Five', tagline: 'Institutional engagement' },
  { name: 'Client Six', tagline: 'BTL activation' },
  { name: 'Client Seven', tagline: 'Conference & MICE' },
  { name: 'Client Eight', tagline: 'Branding & production' },
]
