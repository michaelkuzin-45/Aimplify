/**
 * The four exhibitions, in the order of their doors: two client case studies and two demonstrations of our own. Every statement about a client was
 * checked against the live website, the project's own source or the agreed scope. No results are claimed that no data
 * supports. The demonstration is labelled as one wherever it appears. Used by the pages, and written into each page's
 * HTML by scripts/make-pages.mjs, so this file imports nothing.
 */
export type ProjectId = 'exotics' | 'markov-automotive' | 'logistics' | 'arkommunities'

export interface Project {
  id: ProjectId
  /** 'client' is work delivered for a business; 'concept' is our own demonstration and no client's. */
  kind: 'client' | 'concept'
  name: string
  /** The word set monumentally behind the exhibition's opening. */
  word: string
  industry: string
  /** One or two sentences for the doorway and the page's description. */
  intro: string
  /** Where the real thing is: the client's website, or our demonstration page. */
  live: string
  /** The address or name as written on buttons, so the destination is clear. */
  host: string
  accent: string
  /** The line that opens the exhibition. */
  opening: string
  objective: string
  overview: string
  challenge: string[]
  built: [title: string, text: string][]
  behind: [title: string, text: string][]
  /** Who supplied what: ours kept apart from the client's and other companies'. */
  notOurs: string[]
  outcomes: string[]
  desk: [alt: string, file: string][]
  phone: [alt: string, file: string][]
  /** The whole walk through the work, as one tall picture for a computer and one for a phone. */
  walk: { desk: [file: string, height: number]; phone: [file: string, height: number]; note: string }
  /** Points marked on the first desktop picture, in percent from its left and top. */
  callouts: [x: number, y: number, title: string, text: string][]
}

const shot = (id: ProjectId, name: string) => `/images/projects/${id}/${name}.webp`
const shots = (id: ProjectId, kind: 'desk' | 'phone', alts: string[]): [string, string][] => alts.map((alt, i) => [alt, shot(id, `${kind}-${i + 1}`)])

export const PROJECTS: Project[] = [
  {
    id: 'exotics',
    kind: 'concept',
    name: 'Exotic Rental Concept',
    word: 'Exotics',
    industry: 'Proposed website concept',
    intro: 'A proposed website concept for an exotic car rental business: a showroom you scroll through, a fleet to look over and two short ways to book. Not a completed or commissioned project.',
    live: '/demos/exotics.html',
    host: 'the concept site',
    accent: '#e2ac66',
    opening: 'The car first. Then one easy way to ask for it.',
    objective: 'Propose how an exotic car rental business could show its fleet like a showroom and turn interest into a request in very few steps.',
    overview: 'This is a concept proposed by AimPlify. It is not a finished or commissioned client project and not any company’s website. The company shown, Sample Exotics, does not exist, and the cars and photographs are illustrations.',
    challenge: [
      'Someone looking at exotic cars decides with their eyes first, and often wants one soon. A long form between the picture and a person loses them.',
      'A rental still depends on details that must be right: which car, which dates, who is driving and what the business requires. The short way and the careful way both need a place.',
    ],
    built: [
      ['A showroom to scroll', 'A car turns in front of the visitor as they read, from arrival to close-up.'],
      ['A fleet to look over', 'Each car shown large in the same manner, so choosing is easy.'],
      ['Drive tonight', 'Two fields, a name and a number, for someone who wants to be called now.'],
      ['Reserve', 'Car and dates first, then contact details, for someone planning ahead.'],
      ['Computer and phone', 'A layout of its own for each, with the demonstration site to try.'],
    ],
    behind: [
      ['Design', 'Black marble, champagne metal, monumental lettering and one warm light.'],
      ['Development', 'A self-contained demonstration page, and a 3D car drawn with Three.js on computers, with rendered views elsewhere.'],
      ['What a real one would need', 'The business’s own cars and photographs, its terms and requirements, a tested way to receive requests, and its approval of every claim.'],
    ],
    notOurs: ['Photographs are openly licensed works by their photographers, credited beside them. The 3D car is a public-domain model.', 'Vehicle names belong to their makers. No maker or rental company is connected with this concept.'],
    outcomes: ['A concept you can try: the showroom, the fleet, both booking paths and the demonstration site.', 'No results are claimed. It is a proposal.'],
    desk: shots('exotics', 'desk', ['The concept site on a computer', 'The fleet on the concept site', 'The booking form on the concept site']),
    phone: shots('exotics', 'phone', ['The concept site on a phone', 'The fleet on a phone', 'Booking on a phone']),
    walk: { desk: [shot('exotics', 'walk-desk'), 3000], phone: [shot('exotics', 'walk-phone'), 4220], note: 'A concept page built by AimPlify. Sample Exotics is not a real company.' },
    callouts: [
      [50, 34, 'The word, then the car', 'One large word and one large car, before anything asks to be read.'],
      [86, 9, 'Drive tonight, always in reach', 'The short way stays in the header on every size of screen.'],
      [42, 88, 'Two ways on', 'Look over the fleet, or go straight to reserving.'],
    ],
  },
  {
    id: 'markov-automotive',
    kind: 'client',
    name: 'Markov Automotive',
    word: 'Markov',
    industry: 'Automotive service and performance',
    intro: 'A cinematic website for an enthusiast mechanical shop in Springfield, Virginia, with 3D visualisation, services, shop work and a guided service request.',
    live: 'https://markovautomotive.com/',
    host: 'markovautomotive.com',
    accent: '#ff4b43',
    opening: 'An enthusiast shop, presented with the care its cars get.',
    objective: 'Present an enthusiast shop with the care its cars get: what it does, what it has worked on, and an organised way to ask for service.',
    overview: 'Markov Automotive is an enthusiast mechanical shop in Springfield, Virginia: maintenance, diagnostics, brakes and suspension, turbo systems and performance installs. AimPlify designed and built its website.',
    challenge: [
      'The shop specialises in enthusiast cars, modified cars and custom or do-it-yourself builds, and also looks after everyday cars. A visitor needs to see that range quickly.',
      'A useful service request needs the car, the problem or the plan, and timing. The site asks for those in order instead of leaving a blank message box.',
    ],
    built: [
      ['A scroll-driven homepage', 'The view moves round a car as the visitor scrolls, pausing on brakes and suspension, diagnostics and performance. It is a digital visualisation and is labelled as one.'],
      ['Services and workshop', 'Pages that explain each service, and a workshop page with an interactive 3D car to look over.'],
      ['The Work exhibition', 'A guided 3D tour through a conceptual workshop built in Blender, then a browser of the shop’s projects.'],
      ['Customer inquiry', 'A five-step service request (service, vehicle, timing, contact, review) and a separate contact page.'],
      ['Phone and desktop', 'Layouts, camera views and controls made for each, with the 3D loaded only where it is used.'],
    ],
    behind: [
      ['Design', 'Graphite and red, heavy extended headlines and rendered scenes, with motion that follows the visitor’s scrolling.'],
      ['Development', 'React and TypeScript with Vite and React Router; Three.js through React Three Fiber; GSAP for scroll choreography; self-hosted fonts.'],
      ['3D production', 'The homepage frames and the Work scene were composed, lit and optimised for the web with Blender.'],
      ['Infrastructure', 'Published on Netlify from the project’s repository.'],
    ],
    notOurs: ['The business, its services and its customers’ cars are Markov Automotive’s.', 'Netlify and the open-source libraries are provided by others.', 'Scenes marked “digital visualisation” are illustrations, not photographs of the shop.'],
    outcomes: ['Live at markovautomotive.com.', 'Six pages, from the cinematic homepage to the guided service request.', 'No lead, sales or search figures are published here, because none have been measured by us.'],
    desk: shots('markov-automotive', 'desk', ['Markov Automotive homepage on a computer', 'The Work exhibition entrance', 'The first step of the service request']),
    phone: shots('markov-automotive', 'phone', ['Homepage on a phone', 'The Work exhibition on a phone', 'Service request on a phone']),
    walk: { desk: [shot('markov-automotive', 'walk-desk'), 6750], phone: [shot('markov-automotive', 'walk-phone'), 6752], note: 'Screens captured from markovautomotive.com. The car is a digital model. The shop’s photographs are left out here until their publication is approved.' },
    callouts: [
      [13, 91, 'Headline and two ways in', 'Request service or explore the work, both in reach from the first screen.'],
      [56, 52, 'A car that turns with the page', 'The scroll-driven view is a digital visualisation, composed in Blender.'],
      [92, 96, 'Said plainly', 'The rendered scene carries its own “digital visualization” label.'],
    ],
  },
  {
    id: 'logistics',
    kind: 'concept',
    name: 'Logistics & AI Receptionist',
    word: 'Dispatch',
    industry: 'Illustrative logistics demonstration',
    intro: 'An AimPlify demonstration of what a freight company’s website and AI receptionist could do together. It is not a client project.',
    live: '/demos/logistics.html',
    host: 'the demonstration site',
    accent: '#5fa8ff',
    opening: 'A shipment starts as a phone call. This shows where it could go next.',
    objective: 'Show how a website and an AI receptionist could collect what a dispatcher needs, without anyone retyping it.',
    overview: 'This exhibition is AimPlify’s own demonstration. The company in it, Sample Freight, does not exist, and nothing here comes from any client’s business.',
    challenge: [
      'Freight enquiries arrive at all hours, often while the people who can answer them are driving, loading or already on the phone.',
      'A useful enquiry needs the route, the goods, the timing and a way to call back. Missing one of them means another call.',
    ],
    built: [
      ['A sample freight website', 'Services, a request form and a shipment status panel, laid out for computers and phones. The form is switched off.'],
      ['A call, step by step', 'A written illustration of how an AI receptionist could answer, ask for the details and pass them on.'],
      ['A logistics workflow', 'From first contact to a dispatcher’s follow-up, drawn as a simple route.'],
    ],
    behind: [
      ['Design', 'Midnight, steel and one restrained blue, with map lines and tabular figures.'],
      ['Development', 'One self-contained HTML page with no outside requests, shown here in frames from this site.'],
      ['What a real one would need', 'Your services and questions, your calendar or dispatch tool, and a plan for when a person should take the call.'],
    ],
    notOurs: ['Nothing here is a client’s: the company, routes, references and conversation are invented for the demonstration.', 'A working receptionist relies on voice and phone services from other companies.'],
    outcomes: ['A demonstration you can use: scroll the sample site on a computer or phone, and step through the illustrative call.', 'No results are claimed. It has no customers.'],
    desk: shots('logistics', 'desk', ['The sample freight website on a computer', 'The request form of the sample site', 'The status panel of the sample site']),
    phone: shots('logistics', 'phone', ['The sample site on a phone', 'The request form on a phone', 'The status panel on a phone']),
    walk: { desk: [shot('logistics', 'walk-desk'), 1500], phone: [shot('logistics', 'walk-phone'), 2532], note: 'A demonstration page built by AimPlify. Sample Freight is not a real company.' },
    callouts: [
      [26, 52, 'One clear request', 'The first screen asks for the shipment, not for a blank message.'],
      [76, 40, 'Status at a glance', 'An illustrative panel: where a sample shipment is and what happens next.'],
      [84, 6, 'A person is one call away', 'The phone number slot stays in the header on every size of screen.'],
    ],
  },
  {
    id: 'arkommunities',
    kind: 'client',
    name: 'Arkommunities',
    word: 'Gather',
    industry: 'Community network',
    intro: 'A five-page website that explains a regional network of independent communities of entrepreneurs, craftsmen, artists and builders.',
    live: 'https://arkommunities.com/',
    host: 'arkommunities.com',
    accent: '#dca46a',
    opening: 'An idea people already lived, given a public home.',
    objective: 'Give an idea that already exists between people a clear public home: who Arkommunities are, how they live it out, and how to get in touch.',
    overview: 'Arkommunities describes itself as a regional network of independent communities of entrepreneurs, craftsmen, artists, builders and creators, united by Kingdom values expressed through everyday life in the marketplace. AimPlify designed and built its informational website.',
    challenge: [
      'Arkommunities is not a new platform or institution. It is a name for something people have long done: sharing knowledge, passing on practical skills, mentoring and creating opportunities for one another. The website had to make that easy to understand and to recognise.',
      'That means a good deal of carefully worded text, read comfortably on phones and computers, with an obvious way to make contact.',
    ],
    built: [
      ['Five pages', 'Home, About, Resources, FAQ and Projects, with the client’s own text and images, including the lighthouse artwork used as the main picture.'],
      ['A custom WordPress theme', 'The approved design turned into a theme of our own, with the header, menu and footer managed from WordPress and the pages editable there.'],
      ['Moving parts that serve the words', 'A scrolling line of the guiding principle, questions that open on a click, a star-network animation and gentle reveals as the page is read.'],
      ['Contact and blog pages', 'A contact button that opens an email to the community, and matching designs for blog posts, search results and missing pages.'],
    ],
    behind: [
      ['Design', 'The client chose one design direction from drafts: deep ink blue with gold, teal and ember accents, set in Lora and Poppins.'],
      ['Development', 'WordPress with the Elementor page builder and a custom AimPlify theme. The theme’s effects run from one small script without jQuery.'],
      ['Accessibility', 'A skip-to-content link, a menu that closes with Escape and returns focus, and reduced-motion settings that switch off the star animation, card tilt and cursor glow.'],
      ['Handover', 'The site runs on hosting the client owns and controls; it was built to be handed over and edited.'],
    ],
    notOurs: ['The writing and supplied images are the client’s.', 'WordPress, Elementor, fonts and hosting are provided by other companies and the client.'],
    outcomes: ['Live at arkommunities.com.', 'A five-page informational website that works on phones, tablets and computers.', 'Pages, menu and footer that can be edited in WordPress.', 'No traffic or enquiry figures are published here, because none have been measured by us.'],
    desk: shots('arkommunities', 'desk', ['Arkommunities home page on a computer', 'The “Our Foundation” section', 'The frequently asked questions page']),
    phone: shots('arkommunities', 'phone', ['Home page on a phone', 'A reading section on a phone', 'Questions page on a phone']),
    walk: { desk: [shot('arkommunities', 'walk-desk'), 6750], phone: [shot('arkommunities', 'walk-phone'), 7596], note: 'Screens captured from the home, about and questions pages of arkommunities.com.' },
    callouts: [
      [50, 40, 'The name, unhurried', 'The opening gives the name and its three-part line room before anything else asks for attention.'],
      [50, 22, 'A drawn network', 'A star-network animation sits over the client’s lighthouse artwork, and stops for visitors who ask for reduced motion.'],
      [24, 93, 'The guiding principle', 'A scrolling line keeps the community’s own sentence in view.'],
    ],
  },
]

export const projectById = (id: string) => PROJECTS.find((p) => p.id === id)
export const projectPath = (id?: ProjectId) => (id ? `/projects/${id}` : '/projects')
