// Generates the HTML shell for each page from one table, so titles, descriptions and share tags stay consistent.
// Run: npm run pages   (the generated files are kept with the source)
import { mkdirSync, writeFileSync } from 'node:fs'

const SITE = 'https://aimplify.one'
const AREA = 'Potomac, Rockville and Bethesda, MD'
const nav = [['/', 'Home'], ['/websites.html', 'Websites'], ['/ai-receptionist.html', 'Martian AI'], ['/automation.html', 'Automation'], ['/pricing.html', 'Pricing'], ['/games.html', 'FRONTLINE'], ['/start.html', 'Start a project']]
const packages = [
  { id: 'care', name: 'Care', price: 200, desc: 'Care, $200 a month: website hosting, routine maintenance, basic updates and essential technical support from AimPlify.' },
  { id: 'care-plus', name: 'Care Plus', price: 350, desc: 'Care Plus, $350 a month: everything in Care with more content updates, enhanced support and agreed small website changes.' },
  { id: 'concierge', name: 'Concierge', price: 500, desc: 'Concierge, $500 a month: priority support, advanced maintenance, higher-touch service and agreed automation and AI receptionist support.' },
]

const demos = [
  { id: 'maraval', name: 'Maraval', colour: '#0a0a0c', desc: 'Maraval is an AimPlify website demonstration: a cinematic 3D showroom for an invented exotic car house.' },
  { id: 'kestrel', name: 'Kestrel Motorworks', colour: '#12222e', desc: 'Kestrel Motorworks is an AimPlify website demonstration: an invented performance workshop with interactive 3D machinery.' },
  { id: 'halden', name: 'Halden Studio', colour: '#e9e6df', desc: 'Halden Studio is an AimPlify website demonstration: an invented architecture practice with an interactive house model.' },
]

const pages = [
  { file: 'index', entry: 'home', picture: 'arrival', title: 'AimPlify | Premium websites and AI systems for local businesses', desc: `AimPlify designs premium websites, builds AI receptionists and booking systems, and keeps them running. Serving ${AREA}.`, h1: 'Websites and AI systems that bring you customers.', p: `AimPlify designs premium websites, builds AI receptionists and booking systems, automates follow-up and keeps it all running. Website projects are typically $1,000 to $5,000, with monthly packages from about $200. Serving ${AREA}.` },
  { file: 'websites', picture: 'websites', title: 'Website design and interactive 3D demos | AimPlify', desc: 'Step into three interactive demonstration websites, then plan your own. Website projects are typically $1,000 to $5,000.', h1: 'Websites that make people want to call.', p: 'New websites and redesigns that look premium, load fast on every phone and turn visitors into inquiries.' },
  { file: 'ai-receptionist', picture: 'martian', title: 'Martian AI receptionist | AimPlify', desc: 'Meet Martian, AimPlify\'s AI receptionist. Speak with Martian or the AimPlify AI Receptionist right on this site.', h1: 'Introducing Martian AI.', p: 'An AI receptionist for your business. It answers calls and messages, qualifies leads and books appointments.' },
  { file: 'automation', picture: 'systems', title: 'Booking and business automation | AimPlify', desc: 'Booking, scheduling, forms, lead routing, follow-up and dashboards, connected into one system.', h1: 'We connect the whole business.', p: 'Booking, scheduling, forms, inquiries and follow-up, set up to hand work to each other.' },
  { file: 'pricing', picture: 'suite', title: 'Pricing and monthly packages | AimPlify', desc: 'Website projects typically $1,000 to $5,000. Monthly packages at about $200, $350 and $500.', h1: 'Clear starting points.', p: 'A website project is typically $1,000 to $5,000. Monthly packages are about $200, $350 and $500 a month.' },
  { file: 'games', picture: 'games', title: 'FRONTLINE, a new battlefield in 2027 | AimPlify Games', desc: 'FRONTLINE is a tactical battlefield built for the browser, in development. Target release March 25, 2027, subject to change.', h1: 'A new battlefield arrives in 2027.', p: 'FRONTLINE is an immersive tactical battlefield built for the browser. In development. Target single-player release: March 25, 2027, subject to change. Multiplayer is planned for later in 2027. Contains simulated combat and violence.' },
  { file: 'games/technology', path: 'games/technology', entry: 'technology', picture: 'games', title: 'Interactive 3D technology demonstration | AimPlify', desc: 'A real-time 3D demonstration that runs in your browser: terrain, moving light, vehicles, a drone and physics. Not FRONTLINE gameplay.', h1: 'Real-time 3D, in your browser.', p: 'An AimPlify technology demonstration with terrain, lighting, vehicles, a drone and physics you can set off. It is not FRONTLINE gameplay.' },
  ...demos.map((d) => ({ file: `showcase/${d.id}`, path: `showcase/${d.id}`, entry: `showcase-${d.id}`, demo: d, image: `/images/showcase/${d.id}.webp`, title: `${d.name}, a demonstration website | AimPlify`, desc: d.desc, h1: `${d.name}.`, p: `${d.desc} The business is invented and its forms send nothing.` })),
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
<div id="root">
  <!-- Real text for crawlers and visitors without scripts; replaced when the page starts. -->
  <noscript>
    <main style="padding:48px 6%;max-width:760px;margin:0 auto;font-family:'DM Sans',sans-serif;line-height:1.6">
      <h1>${pg.h1}</h1>
      <p>${pg.p}</p>
      <p>${nav.map(([href, label]) => `<a style="color:#35e6a8;margin-right:16px" href="${href}">${label}</a>`).join('')}</p>
    </main>
  </noscript>
</div>
<script type="module" src="/src/entries/${pg.entry ?? pg.file}.tsx"></script>
</body>
</html>
`
  mkdirSync(new URL(`../${pg.file}.html/..`, import.meta.url), { recursive: true })
  writeFileSync(new URL(`../${pg.file}.html`, import.meta.url), html)
}

mkdirSync(new URL('../src/entries', import.meta.url), { recursive: true })
const entries = { package: ['PackagePage'], home: ['HomePage', '@/home/HomePage'], websites: ['WebsitesPage'], 'ai-receptionist': ['ReceptionistPage'], automation: ['AutomationPage'], pricing: ['PricingPage'], games: ['GamesPage'], technology: ['TechnologyPage', '@/tech/TechnologyPage'], privacy: ['PrivacyPage'], start: ['StartPage'], notfound: ['NotFoundPage'] }
for (const [file, [name, from = `@/pages/${name}`]] of Object.entries(entries)) {
  writeFileSync(new URL(`../src/entries/${file}.tsx`, import.meta.url), `import { mount } from './mount'
import { ${name} } from '${from}'

mount(<${name} />)
`)
}
// demonstration sites stand on their own: their own type, none of AimPlify's page styles
const fonts = {
  maraval: ['@fontsource-variable/unbounded', '@fontsource-variable/jost'],
  kestrel: ['@fontsource/barlow-condensed/latin-500.css', '@fontsource/barlow-condensed/latin-600.css', '@fontsource/barlow-condensed/latin-700.css', '@fontsource/barlow/latin-400.css', '@fontsource/barlow/latin-500.css', '@fontsource/barlow/latin-600.css', '@fontsource/barlow/latin-700.css'],
  halden: ['@fontsource-variable/cormorant-garamond', '@fontsource-variable/cormorant-garamond/wght-italic.css', '@fontsource-variable/jost'],
}
for (const d of demos) {
  writeFileSync(new URL(`../src/entries/showcase-${d.id}.tsx`, import.meta.url), `${fonts[d.id].map((f) => `import '${f}'\n`).join('')}import { mountDemo } from '@/showcase/shared/demo'
import { Site } from '@/showcase/${d.id}/Site'

mountDemo(<Site />)
`)
}
console.log('wrote', pages.length, 'pages')
