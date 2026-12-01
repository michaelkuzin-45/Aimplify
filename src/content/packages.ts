/**
 * The monthly packages and the website price range, as set by the founders. Nothing here promises response times,
 * unlimited work, contract terms or results.
 */
import { COLOR } from './rooms'

export const WEBSITE_RANGE = '$1,000 to $5,000'

export type PlanId = 'care' | 'care-plus' | 'concierge'

export interface Plan {
  id: PlanId
  name: string
  price: number
  accent: string
  /** One line, for the cards. */
  line: string
  /** Who it is for. */
  forWho: string
  /** Short names of what is included, for cards and the room's display. */
  items: string[]
  /** What is included, explained. */
  details: [string, string][]
  /** What it does not cover. */
  limits: string
}

export const PLANS: Plan[] = [
  {
    id: 'care', name: 'Care', price: 200, accent: COLOR.emerald,
    line: 'Your website, professionally maintained.',
    forWho: 'For businesses that want their website professionally maintained without looking after it themselves.',
    items: ['Website hosting', 'Routine maintenance', 'Basic updates', 'Essential support'],
    details: [
      ['Website hosting', 'We keep your site hosted and online.'],
      ['Routine maintenance', 'Regular checks and the technical upkeep a live website needs.'],
      ['Basic website updates', 'Small everyday edits such as hours, text or a photo.'],
      ['Essential technical support', 'Help when something on the website is not working as it should.'],
      ['General upkeep', 'The site stays current and in working order.'],
    ],
    limits: 'Care does not include unlimited revisions or unlimited support. Larger changes and new features are quoted separately.',
  },
  {
    id: 'care-plus', name: 'Care Plus', price: 350, accent: COLOR.sapphire,
    line: 'More ongoing help as you grow.',
    forWho: 'For businesses whose website changes more often and that want more ongoing help.',
    items: ['Everything in Care', 'More content updates', 'Enhanced support', 'Agreed small changes'],
    details: [
      ['Everything in Care', 'Hosting, routine maintenance, basic updates and essential support.'],
      ['Additional content updates', 'More room for new text, photos, services and offers.'],
      ['Enhanced support', 'A higher level of help than Care.'],
      ['Agreed small website changes', 'Small improvements, within what we agree for your package.'],
      ['Basic automation maintenance', 'Upkeep for simple automations, where they are included in your agreement.'],
    ],
    limits: 'Care Plus does not include an unlimited number of changes. The allowance is agreed with you up front.',
  },
  {
    id: 'concierge', name: 'Concierge', price: 500, accent: COLOR.champagne,
    line: 'Priority, higher-touch service.',
    forWho: 'For businesses that depend on their website and systems and want priority, hands-on service.',
    items: ['Everything in Care Plus', 'Priority support', 'Advanced maintenance', 'Agreed automation support'],
    details: [
      ['Everything in Care Plus', 'All of Care and Care Plus.'],
      ['Priority support', 'Your requests are handled ahead of standard ones.'],
      ['Advanced maintenance', 'Deeper technical upkeep for a site with more moving parts.'],
      ['Higher-touch service', 'Closer, more personal attention to how your site and systems are doing.'],
      ['Agreed automation support', 'Support for the automations named in your agreement.'],
      ['AI receptionist support', 'Included where your contract says so.'],
    ],
    limits: 'AI call usage, outside service and API costs, and advanced integrations have defined allowances and scope. AI minutes are not unlimited.',
  },
]

export const planById = (id: string | null | undefined) => PLANS.find((p) => p.id === id)
export const planLabel = (p: Plan) => `${p.name} — $${p.price}/month`

/** The comparison: what differs between the three. `true` is included, a string says how, `false` is not included. */
export const COMPARE: { what: string; values: [boolean | string, boolean | string, boolean | string] }[] = [
  { what: 'Website hosting', values: [true, true, true] },
  { what: 'Maintenance', values: ['Routine', 'Routine', 'Advanced'] },
  { what: 'Website updates', values: ['Basic', 'Additional content', 'Additional content'] },
  { what: 'Support', values: ['Essential', 'Enhanced', 'Priority'] },
  { what: 'Small website changes', values: [false, 'Agreed amount', 'Agreed amount'] },
  { what: 'Automation', values: [false, 'Basic upkeep, where included', 'Agreed support'] },
  { what: 'AI receptionist support', values: [false, false, 'Where in your contract'] },
  { what: 'Higher-touch service', values: [false, false, true] },
]

export const CUSTOM_QUOTE: [string, string][] = [
  ['A new website or redesign', `Quoted on its own, typically ${WEBSITE_RANGE}.`],
  ['Larger changes and new features', 'Anything beyond your package is scoped and priced before work starts.'],
  ['Advanced integrations', 'Connecting booking, payment or business tools depends on what those tools allow.'],
  ['AI usage and outside services', 'Call minutes, messaging and third-party API costs depend on use and are set out in your agreement.'],
]

export const AFTER_CHOOSING: [string, string][] = [
  ['Send your request', 'The package you chose is filled in for you. You can change it.'],
  ['We talk it through', 'We learn about your business and answer your questions.'],
  ['We confirm the details', 'What is included, any allowances and the price, before you agree to anything.'],
  ['We get started', 'Only after you say yes. Choosing a package here does not start billing or a subscription.'],
]
