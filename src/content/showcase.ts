/**
 * The three demonstration websites. They are conceptual examples built to show what AimPlify can make; none of them is a
 * real business, and none carries an invented company name.
 */
export interface Demo {
  id: 'automotive' | 'home-services' | 'real-estate'
  name: string
  short: string
  kind: string
  line: string
  shows: string[]
  accent: string
  href: string
}

export const DEMOS: Demo[] = [
  {
    id: 'automotive', name: 'Luxury Automotive Website Demo', short: 'Luxury Automotive', kind: 'Exotic car rental', accent: '#c9a96a', href: '/websites/automotive',
    line: 'A premium rental site: cinematic photography, vehicle pages with galleries, a reservation request and an automated follow-up example.',
    shows: ['Four vehicles, each with its own photo gallery and details', 'Fleet filtering, a reservation request with a live estimate', 'How a rental inquiry moves through an automated follow-up'],
  },
  {
    id: 'home-services', name: 'Home Services Website Demo', short: 'Home Services', kind: 'Heating and cooling', accent: '#f26a1b', href: '/websites/home-services',
    line: 'A trustworthy local-business site with services, an estimate request, scheduling and a visible scheduling workflow.',
    shows: ['Services and service detail pages', 'Estimate and schedule-service forms', 'A scheduling board that shows requests moving to a technician'],
  },
  {
    id: 'real-estate', name: 'Premium Real Estate Website Demo', short: 'Premium Real Estate', kind: 'Luxury homes', accent: '#8f7243', href: '/websites/real-estate',
    line: 'A refined property site: search and filters, photo galleries, a viewing-request calendar and an automated appointment workflow.',
    shows: ['Property search with filters, sorting and saved homes', 'Photo galleries, a payment estimate and a viewing calendar', 'How a viewing request becomes an organised appointment'],
  },
]
export const demoById = (id: string) => DEMOS.find((d) => d.id === id)!
