/**
 * The three demonstration websites. They are conceptual examples built to show what AimPlify can make; none of them is a
 * real business, and none carries an invented company name.
 */
export interface Demo {
  id: 'automotive' | 'home-services' | 'ecommerce'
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
    line: 'A premium rental site with a live 3D showroom, fleet pages, a reservation request and an automation example.',
    shows: ['Three cars you can turn, repaint and view from every angle', 'Fleet, vehicle pages and a reservation request', 'How a rental inquiry becomes a confirmed follow-up'],
  },
  {
    id: 'home-services', name: 'Home Services Website Demo', short: 'Home Services', kind: 'Heating and cooling', accent: '#f26a1b', href: '/websites/home-services',
    line: 'A trustworthy local-business site with services, an estimate request, scheduling and a visible scheduling workflow.',
    shows: ['Services and service detail pages', 'Estimate and schedule-service forms', 'A scheduling board that shows requests moving to a technician'],
  },
  {
    id: 'ecommerce', name: 'Premium E-Commerce Website Demo', short: 'Premium E-Commerce', kind: 'Home audio store', accent: '#b08d57', href: '/websites/ecommerce',
    line: 'A premium online store with a 3D product viewer, comparison, a working demo cart and a fulfillment workflow.',
    shows: ['Shop, product pages and a 3D speaker you can turn', 'Comparison, cart and a simulated checkout', 'An order workflow and a clearly simulated product assistant'],
  },
]
export const demoById = (id: string) => DEMOS.find((d) => d.id === id)!
