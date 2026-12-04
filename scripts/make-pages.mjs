// Generates the HTML shell for each page from one table, so titles, descriptions and share tags stay consistent.
// Run: npm run pages   (the generated files are kept with the source)
import { mkdirSync, writeFileSync } from 'node:fs'
import { PROJECTS } from '../src/content/projects.ts'

const SITE = 'https://aimplify.one'
const AREA = 'Potomac, Rockville and Bethesda, MD'
const nav = [['/', 'Home'], ['/websites.html', 'Websites'], ['/projects', 'Past projects'], ['/ai-receptionist.html', 'Martian AI'], ['/automation.html', 'Automation'], ['/pricing.html', 'Pricing'], ['/games.html', 'FRONTLINE'], ['/start.html', 'Start a project']]
const packages = [
  { id: 'care', name: 'Care', price: 200, desc: 'Care, $200 a month: website hosting, routine maintenance, basic updates and essential technical support from AimPlify.' },
  { id: 'care-plus', name: 'Care Plus', price: 350, desc: 'Care Plus, $350 a month: everything in Care with more content updates, enhanced support and agreed small website changes.' },
  { id: 'concierge', name: 'Concierge', price: 500, desc: 'Concierge, $500 a month: priority support, advanced maintenance, higher-touch service and agreed automation and AI receptionist support.' },
]

const demos = [
  { id: 'automotive', name: 'Luxury Automotive Website Demo', colour: '#0a0a0c', desc: 'A conceptual AimPlify website demonstration: a premium exotic car rental site with photo galleries, a reservation request and an automated follow-up example.' },
  { id: 'home-services', name: 'Home Services Website Demo', colour: '#12304f', desc: 'A conceptual AimPlify website demonstration: a heating and cooling company site with services, estimate and scheduling forms and a scheduling workflow.' },
  { id: 'real-estate', name: 'Premium Real Estate Website Demo', colour: '#fbfaf7', desc: 'A conceptual AimPlify website demonstration: a luxury real estate site with search, photo galleries, a viewing-request calendar and an appointment workflow.' },
]

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const para = (list) => list.map((t) => `<p>${esc(t)}</p>`).join('')
const pairs = (list) => list.map(([t, text]) => `<h3>${esc(t)}</h3><p>${esc(text)}</p>`).join('')
const live = (p) => `<p><a href="${p.live}" target="_blank" rel="noopener noreferrer">${p.kind === 'concept' ? 'Open the demonstration' : `View live website: ${p.host}`}</a></p>`
const caseHtml = (p) => `<h1>${esc(p.name)}</h1><p>${esc(p.industry)}</p><p>${esc(p.intro)}</p>${live(p)}
<h2>Project overview</h2><p><strong>Objective:</strong> ${esc(p.objective)}</p><p>${esc(p.overview)}</p>
<h2>The challenge</h2>${para(p.challenge)}<h2>${p.kind === 'concept' ? 'What the demonstration shows' : 'What AimPlify built'}</h2>${pairs(p.built)}<h2>Behind the build</h2>${pairs(p.behind)}
<h3>${p.kind === 'concept' ? 'What is not ours, and not real' : 'Supplied by others'}</h3>${para(p.notOurs)}
<h2>Interactive preview</h2>${[...p.desk, ...p.phone].map(([alt, src]) => `<img src="${src}" alt="${esc(alt)}" loading="lazy" style="max-width:100%;height:auto">`).join('')}
<h2>Results and outcomes</h2>${para(p.outcomes)}${live(p)}${p.related ? `<h2>${esc(p.related.title)}</h2><p>${esc(p.related.text)}</p><p><a href="${p.related.href}">${esc(p.related.label)}</a></p>` : ''}
<p><a href="/start.html">Start a project</a> · <a href="/projects">Return to all projects</a> · <a href="/">Return to the hotel</a></p>`
const listHtml = `<h1>Past projects</h1><p>Websites AimPlify has designed and built for clients, with a case study for each, and two concepts of our own.</p>${PROJECTS.map((p) => `<h2><a href="/projects/${p.id}">${esc(p.name)}</a></h2><p>${esc(p.industry)}</p><p>${esc(p.intro)}</p>${live(p)}`).join('')}`

const pages = [
  { file: 'projects', path: 'projects', entry: 'projects', image: '/images/rooms/projects/terrace-wide.webp', title: 'Past projects and case studies | AimPlify', desc: 'See websites AimPlify designed and built for Markov Automotive and Arkommunities, and our exotic rental and logistics concepts.', h1: 'Past projects', prerender: listHtml },
  ...PROJECTS.map((p) => ({ file: `projects/${p.id}`, path: `projects/${p.id}`, entry: 'projects', image: `/images/projects/${p.id}/cover.webp`, title: p.kind === 'concept' ? `${p.name}: an AimPlify demonstration` : `${p.name} website case study | AimPlify`, desc: p.intro, h1: p.name, prerender: caseHtml(p) })),
  { file: 'index', entry: 'home', picture: 'arrival', title: 'AimPlify | Premium websites and AI systems for local businesses', desc: `AimPlify designs premium websites, builds AI receptionists and booking systems, and keeps them running. Serving ${AREA}.`, h1: 'Websites and AI systems that bring you customers.', p: `AimPlify designs premium websites, builds AI receptionists and booking systems, automates follow-up and keeps it all running. Website projects are typically $1,000 to $5,000, with monthly packages from about $200. Serving ${AREA}.` },
  { file: 'websites', picture: 'websites', title: 'Website design and interactive 3D demos | AimPlify', desc: 'Step into three interactive demonstration websites, then plan your own. Website projects are typically $1,000 to $5,000.', h1: 'Websites that make people want to call.', p: 'New websites and redesigns that look premium, load fast on every phone and turn visitors into inquiries.' },
  { file: 'ai-receptionist', picture: 'martian', title: 'Martian AI receptionist | AimPlify', desc: 'Meet Martian, AimPlify\'s AI receptionist. Speak with Martian or the AimPlify AI Receptionist right on this site.', h1: 'Introducing Martian AI.', p: 'An AI receptionist for your business. It answers calls and messages, qualifies leads and books appointments.' },
  { file: 'automation', picture: 'systems', title: 'Booking and business automation | AimPlify', desc: 'Booking, scheduling, forms, lead routing, follow-up and dashboards, connected into one system.', h1: 'We connect the whole business.', p: 'Booking, scheduling, forms, inquiries and follow-up, set up to hand work to each other.' },
  { file: 'pricing', picture: 'suite', title: 'Pricing and monthly packages | AimPlify', desc: 'Website projects typically $1,000 to $5,000. Monthly packages at about $200, $350 and $500.', h1: 'Clear starting points.', p: 'A website project is typically $1,000 to $5,000. Monthly packages are about $200, $350 and $500 a month.' },
  { file: 'games', picture: 'games', title: 'FRONTLINE, a new era of tactical combat | AimPlify Games', desc: 'FRONTLINE is an upcoming browser-based tactical combat game, in development. Single-player target release March 25, 2027, subject to change.', h1: 'FRONTLINE. A New Era of Tactical Combat.', p: 'FRONTLINE is an upcoming browser-based tactical combat game set in a fictional modern-era conflict. Single-player target release: March 25, 2027, subject to change. Multiplayer planned for later in 2027.' },
  ...demos.map((d) => ({ file: `websites/${d.id}`, path: `websites/${d.id}`, entry: `website-${d.id}`, demo: d, image: `/images/websites/${d.id}.webp`, title: `${d.name} | AimPlify`, desc: d.desc, h1: `${d.name}.`, p: `${d.desc} It is not a real business and its forms send nothing.` })),
  { file: 'privacy', picture: 'atrium', title: 'Privacy notice | AimPlify', desc: 'What this website collects, who processes it and how to ask about it.', h1: 'Privacy notice.', p: 'What this website collects when you send a request or speak with an AI assistant, and who processes it.' },
  ...packages.map((k) => ({ file: `packages/${k.id}`, path: `packages/${k.id}`, entry: 'package', picture: `suite-${k.id}`, title: `${k.name}, $${k.price} a month | AimPlify`, desc: k.desc, h1: `${k.name}: $${k.price} a month.`, p: `${k.desc} Website projects are separate, typically $1,000 to $5,000.` })),
  { file: 'start', picture: 'start', title: 'Start a project | AimPlify', desc: 'Tell AimPlify what you want to build: website, redesign, AI receptionist, booking or automation.', h1: 'Tell us what you want to build.', p: 'A short request form: your details, what you need help with and a budget range if you have one.' },
  { file: '404', entry: 'notfound', picture: 'atrium', title: 'Page not found | AimPlify', desc: 'That page is not here.', h1: 'That page is not here.', p: 'The address may have changed.', hidden: true },
]

const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230b0f1c'/%3E%3Crect x='6' y='14' width='4' height='12' rx='2' fill='%2335e6a8'/%3E%3Crect x='14' y='5' width='4' height='19' rx='2' fill='%234bb8ff'/%3E%3Crect x='22' y='10' width='4' height='13' rx='2' fill='%239d7bff'/%3E%3C/svg%3E"
const range = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'
const business = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ProfessionalService', name: 'AimPlify', url: `${SITE}/`, description: 'Websites, AI receptionists and business automation for local businesses.', areaServed: ['Potomac, MD', 'Rockville, MD', 'Bethesda, MD', 'North Bethesda, MD'] })

// Pages hand over to each other with a transition, said in the head so the browser knows before any file arrives.
// Chromium only (it alone has navigator.userAgentData): the WebKit we test with crashes on cross-page transitions.
const TRANSITION = "<script>if (navigator.userAgentData) document.head.insertAdjacentHTML('beforeend', '<style>@view-transition { navigation: auto; } @media (prefers-reduced-motion: reduce) { @view-transition { navigation: none; } }</style>')</script>"

for (const pg of pages) {
  const url = pg.file === 'index' ? `${SITE}/` : `${SITE}/${pg.path ?? `${pg.file}.html`}`
  const share = `${SITE}${pg.image ?? `/images/rooms/${pg.picture}-wide.webp`}`
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${pg.title}</title>
<meta name="description" content="${pg.desc}">
${pg.hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
${TRANSITION}
<meta name="theme-color" content="${pg.demo?.colour ?? '#0b0a0c'}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="AimPlify">
<meta property="og:title" content="${pg.title}">
<meta property="og:description" content="${pg.desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${share}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${icon}">
${pg.demo ? `<style>html { background: ${pg.demo.colour}; }</style>` : `<link rel="preload" href="/fonts/syne-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/dmsans-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
  html { background: #0b0a0c; color: #f4efe6; }
  /* self-hosted, latin subset; preloaded so text does not reflow when the fonts arrive */
  @font-face { font-family: "Syne"; font-style: normal; font-weight: 400 800; font-display: swap; src: url(/fonts/syne-latin.woff2) format("woff2"); unicode-range: ${range}; }
  @font-face { font-family: "DM Sans"; font-style: normal; font-weight: 300 700; font-display: swap; src: url(/fonts/dmsans-latin.woff2) format("woff2"); unicode-range: ${range}; }
</style>`}${pg.file === 'index' ? `\n<script type="application/ld+json">${business}</script>` : ''}
</head>
<body>
<div id="root">${pg.prerender ? `
  <!-- The whole case study, for search engines and visitors without scripts; replaced when the page starts. -->
  <main class="prerender" style="padding:96px 6% 48px;max-width:760px;margin:0 auto;font-family:'DM Sans',sans-serif;line-height:1.6">${pg.prerender}</main>
  <script>document.querySelector('.prerender').style.visibility = 'hidden'</script>` : `
  <!-- Real text for crawlers and visitors without scripts; replaced when the page starts. -->
  <noscript>
    <main style="padding:48px 6%;max-width:760px;margin:0 auto;font-family:'DM Sans',sans-serif;line-height:1.6">
      <h1>${pg.h1}</h1>
      <p>${pg.p}</p>
      <p>${nav.map(([href, label]) => `<a style="color:#35e6a8;margin-right:16px" href="${href}">${label}</a>`).join('')}</p>
    </main>
  </noscript>`}
</div>
<script type="module" src="/src/entries/${pg.entry ?? pg.file}.tsx"></script>
</body>
</html>
`
  mkdirSync(new URL(`../${pg.file}.html/..`, import.meta.url), { recursive: true })
  writeFileSync(new URL(`../${pg.file}.html`, import.meta.url), html)
}

mkdirSync(new URL('../src/entries', import.meta.url), { recursive: true })
const entries = { package: ['PackagePage'], home: ['HomePage', '@/home/HomePage'], websites: ['WebsitesPage'], 'ai-receptionist': ['ReceptionistPage'], automation: ['AutomationPage'], pricing: ['PricingPage'], games: ['GamesPage'], projects: ['ProjectsPage', '@/portfolio/ProjectsPage'], privacy: ['PrivacyPage'], start: ['StartPage'], notfound: ['NotFoundPage'] }
for (const [file, [name, from = `@/pages/${name}`]] of Object.entries(entries)) {
  writeFileSync(new URL(`../src/entries/${file}.tsx`, import.meta.url), `import { mount } from './mount'
import { ${name} } from '${from}'

mount(<${name} />)
`)
}
// demonstration sites stand on their own: their own type, none of AimPlify's page styles
const fonts = {
  automotive: ['@fontsource-variable/cormorant-garamond', '@fontsource-variable/jost'],
  'home-services': ['@fontsource/barlow-condensed/latin-600.css', '@fontsource/barlow-condensed/latin-700.css', '@fontsource/barlow/latin-400.css', '@fontsource/barlow/latin-500.css', '@fontsource/barlow/latin-600.css', '@fontsource/barlow/latin-700.css'],
  'real-estate': ['@fontsource-variable/cormorant-garamond', '@fontsource-variable/jost'],
}
for (const d of demos) {
  writeFileSync(new URL(`../src/entries/website-${d.id}.tsx`, import.meta.url), `${fonts[d.id].map((f) => `import '${f}'\n`).join('')}import { mountDemo } from '@/websites/shared/demo'
import { Site } from '@/websites/${d.id}/Site'

mountDemo(<Site />)
`)
}
console.log('wrote', pages.length, 'pages')
