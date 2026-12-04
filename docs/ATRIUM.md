# aimplify.one: how the site is built

## Run it

| Command | What it does |
|---|---|
| `npm run dev` | Local site at http://localhost:5190 |
| `npm run build` then `npm run preview` | The production build at http://localhost:4190 |
| `npm run typecheck` | TypeScript only |
| `npm test` | Facts that must stay true: countdown date, prices, agent IDs, sitemap, pictures |
| `npm run test:e2e` | Browser tests against the preview server (pages, tour, demos, forms, conversations) |

Browser tests use the installed Chrome. For WebKit (Safari's engine): `npx playwright-core install webkit`, then
`ENGINE=webkit node tests/e2e/site.mjs <address>`. WebKit refuses port 4190, so serve the build elsewhere
(`npx vite preview --port 4291`). Form tests intercept the form service; nothing is sent.

Add `?tier=full|lite|mobile|static` to the homepage address to force an experience.

## Publishing

Netlify builds and publishes the `main` branch (`netlify.toml`: `npm run build`, folder `dist`). **Pushing to `main`
puts the change live.** To go back, publish an earlier deploy from the site's Deploys list in Netlify, or revert the
commit and push.

## The experiences

| Tier | Who gets it | What it draws |
|---|---|---|
| `full` | computers | the walk with floor reflections; live suite on pricing and package pages |
| `lite` | tablets, narrow windows | the walk with half-size light pictures, no reflections |
| `mobile` | phones | the walk with its own camera positions and lenses, touch look-around, fewer particles, lower resolution, frames only while something moves quickly or at 30 per second at rest; rooms drawn live on inner pages |
| `static` | reduced motion, save-data, 2G, very low memory, weak or no WebGL 2, "Pictures only", or a 3D failure | one rendered picture per room with the same words, packages and form |

Words, navigation, prices and the form are ordinary HTML and do not wait for any 3D.

## Pages

`/`, `/projects` and `/projects/<client>` (see [PORTFOLIO.md](PORTFOLIO.md)), `/websites.html`, `/ai-receptionist.html`, `/automation.html`, `/pricing.html`, `/packages/care`,
`/packages/care-plus`, `/packages/concierge`, `/games.html` (FRONTLINE), `/websites/automotive`,
`/websites/home-services`, `/websites/real-estate`, `/start.html`, `/privacy.html`, `/404.html`. The previous site's addresses
are redirected in `netlify.toml`.

## Where things live

| To change | Edit |
|---|---|
| Room headlines, buttons, colours | `src/content/rooms.ts` (order: `src/atrium/chapters.ts`) |
| Monthly packages, comparison table, website price range | `src/content/packages.ts` (also `rooms.ts` and `scripts/make-pages.mjs`) |
| Camera routes (computer and phone), scroll pacing, framing | `src/atrium/story.ts` |
| A room's moving parts | `src/atrium/scene/` |
| The two assistants: agent IDs, wording, consent text | `src/voice/agents.ts` |
| The conversation window | `src/voice/Console.tsx`, `src/voice/voice.css` |
| Martian Nova | `src/nova/` |
| Demonstration websites | `src/websites/<automotive|home-services|real-estate>/`, shared parts in `src/websites/shared/`, list in `src/content/showcase.ts` |
| The countdown boards inside the 3D rooms (home games chamber and showroom) | `src/frontline/CountdownBoard.tsx` |
| FRONTLINE words, countdown, timeline | `src/pages/GamesPage.tsx`, `src/frontline/Hero.tsx`, `src/content/frontline.ts` |
| FRONTLINE 3D showroom (drawing, camera) and the concept scene on its screens | `src/frontline/Showroom.tsx`, `src/frontline/roomPlan.ts`, `src/frontline/gameView.ts` |
| FRONTLINE showroom's room, furniture and computers | `scripts/blender/frontline/room.py` (then bake and pack, below) |
| Privacy notice | `src/pages/PrivacyPage.tsx` |
| Request form and where it is sent | `src/components/RequestForm.tsx`, `src/lib/submit.ts` |
| Page titles, descriptions and addresses | `scripts/make-pages.mjs`, then `npm run pages`; `public/sitemap.xml` |

## The assistants

Conversations run inside the site through ElevenLabs' React SDK (`@elevenlabs/react`) using each agent's public ID;
no key is in the code. Each agent has its own allow-list of web addresses in the ElevenLabs dashboard, so live
conversations work on aimplify.one and are refused from localhost and preview addresses. Tests use a stand-in service;
check real conversations on the live site. The microphone is requested only after the visitor presses a start button.

## The pricing booths

`/pricing.html` opens on the consultation suite. Choosing a booth (a click on its screen or seating in the room, or the
three buttons beneath) walks the camera along an authored route to a seat in front of that screen, and the package's
details appear beside it, with "Ask About <package>" going to `/start.html?plan=<id>`. The choice is kept in the address
(`#care`) and for the visit. Return to Showroom (or Escape) walks back; another booth can be chosen at any time.

| To change | Edit |
|---|---|
| The routes and seats | `src/atrium/lib/booths.ts` (checked against the furniture and glass by `tests/unit/booths.test.mjs`) |
| How the camera travels (one speed-limited spring along the route, so repeated clicks bend the motion) | `src/atrium/lib/director.ts` |
| Clickable screens and seating, the lit booth | `src/atrium/scene/Suite.tsx` |
| The words, comparison and buttons | `src/components/BoothHero.tsx`, `src/content/packages.ts` |

Without 3D (reduced motion, no WebGL) the same buttons and panel work over the suite's pictures.
`tests/e2e/booths.mjs` drives all of it on a computer and a phone.

## Photographs on the demonstration sites

The three demonstration sites use photographs, not 3D models. Every picture is CC0, public domain, CC BY or CC BY-SA, found
with `node scripts/commons.mjs sheet <name> "<query>" ...` (Openverse and Wikimedia Commons, which offer only those
licences), chosen from the numbered contact sheet and fetched with `node scripts/commons.mjs get <name> <number> <file>`.
Each fetch is recorded in `src/content/credits.json`, which each site's Photo credits page is built from. The real estate
photographs are free-library listing pictures at about 1,000 px wide, so they are shown in cards, galleries and a split
hero rather than full-bleed. A better set (commissioned or licensed photographs) is the main upgrade to make.

## Rebuilding pictures and models

The building is generated by script (`scripts/blender/atrium/`) and lit in Blender 5.1. Its measurements are shared
with the website through `src/atrium/plan.json`.

1. `npm run fonts` (once), then `scripts/blender/atrium/run.sh`: builds and lights the building. This takes about an
   hour or more on a computer without a graphics card (`SAMPLES=` sets the quality).
2. Martian: `blender -b <martian_concept_B.blend> --python scripts/blender/atrium/martian.py -- blender/atrium/martian-raw.glb`
3. `npm run atrium`: packs the building, the suite and Martian into `public/models/atrium`.
4. With `npm run dev` running: `npm run screens` (the demonstration sites, including the atrium's screens), `npm run stills` (room and suite
   pictures) and `npm run frontline-stills` (the FRONTLINE showroom).

`/blender/` holds the large working files and is not committed.

## The FRONTLINE showroom

An esports studio modelled in code in Blender 5.1: four stations (desk, 32-inch monitor, glass-sided tower with board,
upright graphics card, cooler, memory, fans and cables, 87-key keyboard, mouse, headset on its stand, gaming chair),
slatted acoustic walls, wall displays, ceiling light panels and the lettered sign. Every model and texture in it is
original (made by these scripts); no third-party asset is used, so there is nothing to attribute. The lettering uses
the site's own Syne typeface.

- `blender -b --factory-startup --python scripts/blender/frontline/room.py -- preview <hero|row|close|pc|chair|wide>`
  draws a quick still (about a minute).
- `blender -b --factory-startup --python scripts/blender/frontline/bake.py -- 128 1.0` bakes the light and exports
  (about 20 minutes on four processor cores). An interrupted bake resumes with a third argument naming what is left,
  for example `shell,furnish`, as long as the room has not changed.
- `node scripts/frontline-assets.mjs` packs it into `public/models/frontline`; then `npm run frontline-stills`.
- `tests/unit/frontline.test.mjs` keeps the camera routes clear of the furniture and walls.

## Rules kept in the copy

- Every business on screen is invented and labelled as a concept or demonstration. Demonstration forms send nothing.
  Dashboard figures say "Example data".
- Martian is the approved concept model. Its parts move on pivots; its shape is unchanged. Its glass panels show a
  sample conversation and say so.
- Martian Nova: name, "The Next Generation of Martian AI", "Coming 2027". No abilities, no demonstration. It is one
  machine on one axis: a gunmetal shell in two halves that part along guide rods, two plates, two rings pinned at their
  poles, a suspension rod; `src/nova/NovaCore.tsx`.
- Packages promise no unlimited work, response times or results. Choosing one sends an inquiry; nothing is billed.
- FRONTLINE: in development, target single-player release March 25, 2027 (countdown to 00:00 US Eastern, from the
  documented start December 1, 2026) subject to change, multiplayer planned for later in 2027 and not playable. The
  showroom's monitors show an original concept visualization and say so. The timeline marker is calendar progress, never
  a completion percentage. No violence wording in the marketing copy.
- Assistants are described as AI, with ElevenLabs named as the voice technology provider.
- Prices are "typically" for websites. No testimonials.
- The form shows success only when the form service accepts the request.

## Known limits

- Chrome-family browsers get the animated hand-over between pages; others change page plainly (Playwright's WebKit
  crashes on cross-page transitions).
