/** The rooms of the homepage: what each one says, where it sends you, and its colour. */
import type { ChapterId } from '@/atrium/chapters'
import type { AgentKey } from '@/voice/agents'

export const COLOR = {
  champagne: '#e2c48f',
  amber: '#ffc27a',
  emerald: '#3fd6a0',
  sapphire: '#7c9dff',
  cyan: '#6fd6f5',
  violet: '#a98fff',
  nova: '#93a4ff',
  teal: '#43d3c8',
  steel: '#9bbde0',
} as const

export interface Action {
  label: string
  href?: string
  /** Walk on to this room instead of leaving the page. */
  to?: ChapterId
  /** Open a live conversation, here on the page. */
  talk?: AgentKey
}

export interface RoomCopy {
  id: ChapterId
  /** Name in the floor directory. */
  name: string
  accent: string
  title: string
  text: string
  actions: Action[]
  note?: string
}

export const ROOMS: RoomCopy[] = [
  {
    id: 'arrival', name: 'Entrance', accent: COLOR.champagne,
    title: 'Websites and AI systems that bring you customers.',
    text: 'AimPlify builds premium websites, AI receptionists, booking systems and business automation, and keeps them running.',
    actions: [{ label: 'Start your project', href: '/start.html' }, { label: 'See pricing', href: '/pricing.html' }, { label: 'Take the tour', to: 'atrium' }],
  },
  {
    id: 'atrium', name: 'Atrium', accent: COLOR.champagne,
    title: 'One team for the whole front desk.',
    text: 'Your website, your phone, your bookings and your follow-up, built to work as a single system.',
    actions: [{ label: 'Begin with Martian', to: 'martian' }, { label: 'Jump to websites', to: 'websites' }],
  },
  {
    id: 'gallery', name: 'Upper gallery', accent: COLOR.emerald,
    title: 'Made to impress. Built to be used.',
    text: 'The care that goes into this building goes into your business: it has to look the part and still get a customer to call, book or ask.',
    actions: [{ label: 'Start your project', href: '/start.html' }, { label: 'Meet Martian', to: 'martian' }],
  },
  {
    id: 'martian', name: 'Martian AI', accent: COLOR.violet,
    title: 'Meet Martian AI.',
    text: 'An AI receptionist that answers customers, collects the details of a lead and helps book appointments. Speak with Martian right here.',
    actions: [{ label: 'Speak with Martian', talk: 'martian' }, { label: 'AimPlify Receptionist', talk: 'receptionist' }, { label: 'About Martian', href: '/ai-receptionist.html' }],
    note: 'The conversation on the glass is a sample. The buttons start a real one.',
  },
  {
    id: 'nova', name: 'Martian Nova', accent: COLOR.nova,
    title: 'Martian Nova.',
    text: 'The next generation of Martian AI. Coming 2027.',
    actions: [{ label: 'See the unveiling', href: '/ai-receptionist.html#nova' }, { label: 'Speak with Martian today', talk: 'martian' }],
    note: 'A future concept. There is nothing to try yet.',
  },
  {
    id: 'systems', name: 'Automation', accent: COLOR.teal,
    title: 'From first question to follow-up.',
    text: 'Inquiry, lead capture, AI processing, booking, notifications and follow-up, connected so nobody retypes anything.',
    actions: [{ label: 'Explore Automation', href: '/automation.html' }, { label: 'Build my system', href: '/start.html?need=automation' }],
    note: 'The workflow and dashboard use example data.',
  },
  {
    id: 'games', name: 'FRONTLINE', accent: COLOR.steel,
    title: 'A new battlefield arrives in 2027.',
    text: 'FRONTLINE: an immersive tactical battlefield built for the browser. In development.',
    actions: [{ label: 'Discover FRONTLINE', href: '/games.html' }, { label: 'Explore 3D Technology', href: '/games/technology' }],
    note: 'Working title. Target date subject to change. Contains simulated combat and violence.',
  },
  {
    id: 'websites', name: 'Websites', accent: COLOR.cyan,
    title: 'Websites you can step into.',
    text: 'Open three live demonstration sites, each with its own style, then picture yours. Projects are typically $1,000 to $5,000.',
    actions: [{ label: 'Open the showroom', href: '/websites.html' }, { label: 'Start your project', href: '/start.html?need=website' }],
    note: 'Demonstration sites for invented businesses. Select a screen to open one.',
  },
  {
    id: 'packages', name: 'Packages', accent: COLOR.champagne,
    title: 'Keep it running. Keep it growing.',
    text: 'Websites are typically $1,000 to $5,000. Monthly packages cover what comes after launch.',
    actions: [],
  },
  {
    id: 'start', name: 'Start a project', accent: COLOR.amber,
    title: 'Tell us what you want to build.',
    text: 'A few details are enough to start the conversation.',
    actions: [],
  },
]
