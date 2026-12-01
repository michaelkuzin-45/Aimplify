import type { Industry } from '@/lib/journey'

export type IndustryData = {
  id: Industry
  label: string
  /** Fictional brand used only for this sample. Not a real business. */
  brand: string
  tagline: string
  sub: string
  accent: string
  accent2: string
  services: { title: string; text: string; detail: string; bullets: string[] }[]
  hours: string
  slots: string[]
  serviceLabel: string
  basicTitle: string
}

export const INDUSTRIES: IndustryData[] = [
  {
    id: 'car-rental', label: 'Car rental', brand: 'Northline Rentals',
    tagline: 'Pick up something great.', sub: 'Book in minutes. Clear pricing, flexible pickup, no counter queue.',
    accent: '#ff8a4c', accent2: '#ffd166',
    services: [
      { title: 'Daily rentals', text: 'Compact to SUV, ready when you are.', detail: 'Pick a car, pick a day. Pickup is quick and the paperwork is done online before you arrive.', bullets: ['Compact to SUV','Same-day pickup','Online check-in'] },
      { title: 'Weekend specials', text: 'Make the trip worth it.', detail: 'Friday to Monday bundles for trips, events and visiting family.', bullets: ['Flexible pickup times','Mileage included','Easy extensions'] },
      { title: 'Long-term', text: 'Weeks or months, one simple plan.', detail: 'Weeks or months on one simple plan, with service and swaps handled for you.', bullets: ['Monthly billing','Maintenance included','Swap vehicles as needs change'] },
    ],
    hours: 'Mon-Sun 7am-8pm', slots: ['Fri pickup', 'Sat pickup', 'Sun pickup'], serviceLabel: 'Vehicle', basicTitle: 'Northline Rentals - Car Rental',
  },
  {
    id: 'restaurant', label: 'Restaurant', brand: 'Hearth & Vine',
    tagline: 'Seasonal food, shared tables.', sub: 'Reserve a table, see tonight\'s menu, and ask us anything.',
    accent: '#e8b04a', accent2: '#c0563f',
    services: [
      { title: 'Dinner', text: 'A changing menu, cooked on open fire.', detail: 'A short menu that changes with the season, cooked over open fire and served to share.', bullets: ['Vegetarian options','Walk-ins welcome at the bar','Wine by the glass'] },
      { title: 'Private events', text: 'Birthdays and team dinners, handled.', detail: 'Birthdays, rehearsals and team dinners in our back room, planned with you.', bullets: ['Seats up to 24','Set or shared menus','Dedicated host'] },
      { title: 'Catering', text: 'Bring the table to your place.', detail: 'Bring the table to your place. Set up, serve and clean up, all handled.', bullets: ['Office lunches','Weddings and parties','Dietary needs covered'] },
    ],
    hours: 'Tue-Sun 5pm-10pm', slots: ['6:00 pm', '7:30 pm', '9:00 pm'], serviceLabel: 'Party size', basicTitle: 'Hearth & Vine Restaurant',
  },
  {
    id: 'accounting', label: 'Law / accounting', brand: 'Calder & Finch',
    tagline: 'Clear answers. Fewer surprises.', sub: 'Request a consultation online. We reply the same business day.',
    accent: '#4aa3ff', accent2: '#8bd3ff',
    services: [
      { title: 'Tax planning', text: 'Personal and small business.', detail: 'Plan ahead instead of scrambling in April, for individuals and small businesses.', bullets: ['Year-round support','Clear written summary','Secure document upload'] },
      { title: 'Bookkeeping', text: 'Monthly, tidy, on time.', detail: 'Monthly books that are tidy and on time, so you always know where you stand.', bullets: ['Monthly reports','Bank reconciliation','Payroll support'] },
      { title: 'Consultations', text: 'Thirty minutes, no obligation.', detail: 'Thirty minutes to talk through your situation. No obligation.', bullets: ['In person or video','Same-day replies','No jargon'] },
    ],
    hours: 'Mon-Fri 9am-5pm', slots: ['Tue 10:00', 'Wed 2:00', 'Thu 11:30'], serviceLabel: 'Topic', basicTitle: 'Calder & Finch - Accounting Services',
  },
  {
    id: 'landscaping', label: 'Landscaping', brand: 'Greenway Landscapes',
    tagline: 'Yards you want to be in.', sub: 'Request a free estimate and pick a visit time online.',
    accent: '#5fd38a', accent2: '#b6f0c7',
    services: [
      { title: 'Lawn care', text: 'Weekly or seasonal plans.', detail: 'Weekly or seasonal mowing, edging and feeding, tailored to your yard.', bullets: ['Seasonal plans','Weed control','Reliable crews'] },
      { title: 'Design and install', text: 'Beds, patios, planting.', detail: 'Beds, patios and planting designed with you and installed by our crew.', bullets: ['Site visit and plan','Native plantings','Clean finish'] },
      { title: 'Cleanups', text: 'Spring and fall resets.', detail: 'Spring and fall resets: leaves, pruning, mulch and haul-away.', bullets: ['One-time or recurring','Debris removal','Fast turnaround'] },
    ],
    hours: 'Mon-Sat 7am-5pm', slots: ['Mon visit', 'Wed visit', 'Sat visit'], serviceLabel: 'Service', basicTitle: 'Greenway Landscapes - Lawn Services',
  },
]

export const byId = (id: Industry) => INDUSTRIES.find((i) => i.id === id) ?? INDUSTRIES[0]
