/** The rooms of the homepage: what each one says, where it sends you, and its colour. */
import type { ChapterId } from '@/atrium/chapters'

export const COLOR = {
  champagne: '#e2c48f',
  amber: '#ffc27a',
  emerald: '#3fd6a0',
  sapphire: '#7c9dff',
  cyan: '#6fd6f5',
  violet: '#a98fff',
  teal: '#43d3c8',
  steel: '#9bbde0',
} as const

export interface Action {
  label: string
  href?: string
  /** Walk on to this room instead of leaving the page. */
  to?: ChapterId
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
    actions: [{ label: 'See what we build', to: 'websites' }, { label: 'View packages', to: 'packages' }],
  },
  {
    id: 'gallery', name: 'Upper gallery', accent: COLOR.emerald,
    title: 'Made to impress. Built to be used.',
    text: 'The care that goes into this building goes into your site: it has to look the part and still get a visitor to call, book or ask.',
    actions: [{ label: 'Start your project', href: '/start.html' }, { label: 'Visit the website room', to: 'websites' }],
  },
  {
    id: 'websites', name: 'Websites', accent: COLOR.cyan,
    title: 'This could be your business.',
    text: 'New websites and redesigns that look premium, work on every phone and turn visitors into inquiries. Typically $1,000 to $5,000.',
    actions: [{ label: 'Explore Websites', href: '/websites.html' }, { label: 'Start your project', href: '/start.html?need=website' }],
    note: 'The screens show concept designs for invented businesses.',
  },
  {
    id: 'martian', name: 'Martian AI', accent: COLOR.violet,
    title: 'Introducing Martian AI.',
    text: 'An AI receptionist that answers customers, collects the details of a lead and helps book appointments, even after hours.',
    actions: [{ label: 'Talk to Martian', href: '/ai-receptionist.html#talk-to-martian' }, { label: 'AimPlify receptionist demo', href: '/ai-receptionist.html#aimplify-receptionist' }],
    note: 'The conversation on screen is a sample.',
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
    title: 'FRONTLINE, in development.',
    text: 'A tactical first-person war game for the web browser. Single-player target: March 25, 2027, subject to change.',
    actions: [{ label: 'Explore the 3D Technology', href: '/games.html#technology' }, { label: 'Game overview', href: '/games.html' }],
    note: 'Contains simulated combat and violence.',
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
