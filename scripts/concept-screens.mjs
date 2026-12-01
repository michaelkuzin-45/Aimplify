// Draws the concept websites shown on the gallery screens and saves them as tall pictures.
// Every business is invented. Photographs are renders of this project's own building.
//   npm run screens
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const OUT = 'public/images/screens'
mkdirSync(OUT, { recursive: true })

/** A crop of one of the building's renders, as photography for the hotel concept. */
async function photo(name, region, width, grade = {}) {
  const room = { concierge: 'start', lounge: 'packages', gallery: 'websites' }[name] ?? name
  const from = [`blender/atrium/renders/${name}.png`, `public/images/rooms/${room}-wide.webp`].find(existsSync)
  if (!from) throw new Error(`no picture of ${name}`)
  const meta = await sharp(from).metadata()
  const [x, y, w, h] = region
  const buffer = await sharp(from)
    .extract({ left: Math.round(x * meta.width), top: Math.round(y * meta.height), width: Math.round(w * meta.width), height: Math.round(h * meta.height) })
    .resize(width)
    .modulate({ saturation: grade.saturation ?? 0.9, brightness: grade.brightness ?? 1.08, hue: grade.hue ?? 0 })
    .recomb([[1.06, 0, 0], [0, 1, 0], [0, 0, 0.9]])
    .jpeg({ quality: 90 })
    .toBuffer()
  return `data:image/jpeg;base64,${buffer.toString('base64')}`
}

const font = (file) => `data:font/woff2;base64,${readFileSync(`public/fonts/${file}`).toString('base64')}`
const base = (css, body) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:'DM Sans';src:url(${font('dmsans-latin.woff2')});font-weight:300 700}
@font-face{font-family:'Syne';src:url(${font('syne-latin.woff2')});font-weight:400 800}
*{margin:0;padding:0;box-sizing:border-box}body{width:1520px;overflow:hidden;-webkit-font-smoothing:antialiased}
nav{display:flex;align-items:center;justify-content:space-between;padding:34px 70px}nav ul{display:flex;gap:42px;list-style:none;font-size:20px}
.b{display:inline-block;padding:20px 36px;font-size:21px;font-weight:600}
${css}</style>${body}`

async function hotel() {
  const hero = await photo('concierge', [0, 0.04, 1, 0.9], 1600)
  const a = await photo('lounge', [0.18, 0.2, 0.7, 0.75], 700)
  const b = await photo('gallery', [0.12, 0.12, 0.7, 0.8], 700)
  const c = await photo('systems', [0.15, 0.2, 0.7, 0.75], 700)
  return base(`body{background:#f3ede3;color:#241d17;font-family:'Constantia','Georgia',serif}
  header{position:relative;height:822px;color:#fff;background:url(${hero}) center/cover}
  header::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,13,8,.78),rgba(20,13,8,.12) 62%,rgba(20,13,8,.28))}
  header>*{position:relative;z-index:1}nav b{font-size:38px;font-weight:400;letter-spacing:.02em}nav ul{font-family:'DM Sans'}
  h1{font-size:108px;font-weight:400;line-height:1;letter-spacing:-.02em;padding:96px 70px 0;max-width:900px}
  header p{font:400 25px/1.55 'DM Sans';padding:30px 70px;max-width:690px;opacity:.94}
  .bar{position:absolute;left:70px;right:70px;bottom:38px;z-index:2;display:grid;grid-template-columns:1fr 1fr 1fr auto;background:#fffaf2;color:#241d17;font-family:'DM Sans';border-radius:6px;overflow:hidden}
  .bar div{padding:22px 30px;border-right:1px solid #e4d9c8}.bar small{display:block;font-size:16px;color:#8c7a66}.bar strong{font-size:24px;font-weight:600}
  .bar span{display:grid;place-items:center;padding:0 52px;background:#9c6b3f;color:#fff;font-size:22px;font-weight:600}
  h2{font-size:62px;font-weight:400;padding:100px 70px 44px;max-width:1000px;line-height:1.1}
  .rooms{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:28px;padding:0 70px}.rooms img{width:100%;height:520px;object-fit:cover}
  .rooms h3{font-size:34px;font-weight:400;margin-top:22px}.rooms p{font:400 20px/1.6 'DM Sans';color:#6d5c4a;margin-top:8px}
  .quote{margin:104px 70px 0;padding:88px;background:#241d17;color:#f3ede3;font-size:52px;line-height:1.3;text-align:center}
  .quote .b{background:#c9935f;color:#1c140d;font-family:'DM Sans';margin-top:42px}`,
  `<header><nav><b>Maison Aurel</b><ul><li>Rooms</li><li>Dining</li><li>Events</li><li>Visit</li></ul></nav>
  <h1>Stay somewhere worth remembering.</h1><p>A quiet hotel of tall rooms and late light, five minutes from the river.</p>
  <div class="bar"><div><small>Arrive</small><strong>Friday, June 12</strong></div><div><small>Leave</small><strong>Sunday, June 14</strong></div><div><small>Guests</small><strong>Two adults</strong></div><span>Check availability</span></div></header>
  <h2>Three ways to spend a night with us.</h2>
  <div class="rooms"><div><img src="${a}"><h3>The Lounge Suite</h3><p>A sitting room of its own and the long evening view.</p></div><div><img src="${b}"><h3>Gallery Room</h3><p>Calm, warm and close to everything.</p></div><div><img src="${c}"><h3>Atrium Room</h3><p>Wakes to the light from above.</p></div></div>
  <div class="quote">Dinner is served in the atrium from six.<br><span class="b">Reserve a table</span></div><div style="height:80px"></div>`)
}

const car = `<svg viewBox="0 0 900 300" width="900"><defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb070"/><stop offset=".45" stop-color="#ff6a2a"/><stop offset="1" stop-color="#6d1f06"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe2ff" stop-opacity=".9"/><stop offset="1" stop-color="#101827"/></linearGradient><radialGradient id="s"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="455" cy="262" rx="430" ry="24" fill="url(#s)"/>
<path d="M52 214C50 180 62 160 108 150L236 132C300 88 360 66 452 64C560 62 622 90 690 130L806 148C850 156 866 178 862 214L842 232H772C768 188 738 162 700 162S632 188 628 232H292C288 188 258 162 220 162S152 188 148 232H70Z" fill="url(#p)"/>
<path d="M272 132C322 96 372 80 436 79L446 132ZM466 79C550 80 602 98 654 130L468 132Z" fill="url(#g)"/>
<path d="M70 178H180M720 176L850 182" stroke="#ffe3c8" stroke-width="5" stroke-linecap="round" opacity=".8"/>
<g fill="#0d0f15"><circle cx="220" cy="226" r="54"/><circle cx="700" cy="226" r="54"/></g><g fill="none" stroke="#b9c0cf" stroke-width="7"><circle cx="220" cy="226" r="31"/><circle cx="700" cy="226" r="31"/><path d="M220 195V257M189 226H251M198 204L242 248M242 204L198 248M700 195V257M669 226H731M678 204L722 248M722 204L678 248" stroke-width="4"/></g></svg>`

const rental = base(`body{background:#0c0e13;color:#f2f1ee;font-family:'DM Sans'}
  nav b{font:700 34px 'Bahnschrift';letter-spacing:.01em}nav .b{background:#ff7a36;color:#160a02;border-radius:40px;padding:14px 30px;font-size:19px}
  header{position:relative;height:923px;background:radial-gradient(ellipse 60% 45% at 66% 66%,rgba(255,110,40,.34),transparent),linear-gradient(#10131b,#0c0e13)}
  h1{font:700 142px/.94 'Bahnschrift';letter-spacing:-.015em;padding:70px 70px 0}h1 em{display:block;font-style:normal;color:#ff7a36}
  header p{font-size:26px;color:#b9bfcc;padding:26px 70px;max-width:620px;line-height:1.55}
  header svg{position:absolute;right:20px;bottom:150px;width:960px;height:320px}
  .bar{position:absolute;left:70px;right:70px;bottom:40px;display:flex;gap:16px;padding:18px;background:#171b26;border-radius:22px;border:1px solid #2a3042}
  .bar div{flex:1;padding:8px 20px}.bar small{display:block;color:#8b93a6;font-size:16px}.bar strong{font-size:24px}.bar .b{background:#ff7a36;color:#160a02;border-radius:14px}
  h2{font:700 64px 'Bahnschrift';padding:90px 70px 40px}
  .fleet{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;padding:0 70px}
  .fleet>div{background:linear-gradient(160deg,#1c2130,#12151e);border-radius:26px;padding:34px;border:1px solid #262c3e}.fleet svg{width:100%;height:130px}
  .fleet h3{font:700 36px 'Bahnschrift';margin-top:16px}.fleet p{color:#9ba3b6;font-size:20px;margin-top:6px}.fleet strong{display:block;margin-top:22px;font-size:30px;color:#ff9a62}
  .cta{margin:90px 70px 0;border-radius:30px;background:linear-gradient(100deg,#ff7a36,#ffb25a);color:#160a02;padding:80px;display:flex;justify-content:space-between;align-items:center}
  .cta h3{font:700 62px/1.05 'Bahnschrift';max-width:760px}.cta .b{background:#160a02;color:#fff;border-radius:40px}`,
  `<header><nav><b>NORTHLINE</b><ul><li>Fleet</li><li>Weekend</li><li>Long term</li><li>Locations</li></ul><span class="b">Request a car</span></nav>
  <h1>Pick up<em>something great.</em></h1><p>Book in minutes. Clear pricing, flexible pickup, no counter queue.</p>${car}
  <div class="bar"><div><small>Pickup</small><strong>Downtown</strong></div><div><small>From</small><strong>Fri, June 12</strong></div><div><small>Until</small><strong>Mon, June 15</strong></div><span class="b">Find cars</span></div></header>
  <h2>The weekend fleet</h2><div class="fleet">${[['Coupe', 'Two doors, all attention.', '$89 a day', 0], ['Tourer', 'Room for four and the bags.', '$74 a day', 180], ['City', 'Small, sharp, easy to park.', '$49 a day', 300]].map(([n, d, p, h]) => `<div><div style="filter:hue-rotate(${h}deg)">${car.replace('width="900"', '')}</div><h3>${n}</h3><p>${d}</p><strong>${p}</strong></div>`).join('')}</div>
  <div class="cta"><h3>Tell us the dates. We will have it waiting.</h3><span class="b">Start a request</span></div><div style="height:80px"></div>`)

const firm = base(`body{background:#f7f8fa;color:#0f1e38;font-family:'DM Sans'}
  nav{border-bottom:1px solid #dde2ec;background:#fff}nav b{font:400 34px 'Constantia',serif}nav .b{background:#0f1e38;color:#fff;border-radius:6px;padding:14px 28px;font-size:19px}
  header{display:grid;grid-template-columns:1.15fr 1fr;height:820px}
  h1{font:400 98px/1.04 'Constantia',serif;letter-spacing:-.02em;padding:110px 40px 0 70px}header p{font-size:25px;line-height:1.6;color:#4c5a74;padding:32px 40px 0 70px;max-width:660px}
  header .row{padding:44px 70px;display:flex;gap:18px}header .row .b:first-child{background:#2f6df6;color:#fff;border-radius:6px}header .row .b:last-child{border:2px solid #0f1e38;border-radius:6px}
  .art{position:relative;background:#0f1e38;overflow:hidden}.art i{position:absolute;display:block}
  .art .c{width:560px;height:560px;border-radius:50%;right:-120px;top:-110px;background:#2f6df6}.art .d{width:330px;height:330px;left:90px;top:230px;background:#8fd0ff;border-radius:0 0 330px 0}
  .art .e{width:280px;height:280px;left:420px;top:380px;border-radius:280px 0 0 0;background:#f0c987}.art .f{left:90px;right:90px;bottom:70px;height:2px;background:rgba(255,255,255,.35)}
  h2{font:400 58px 'Constantia',serif;padding:96px 70px 30px}
  .rows{padding:0 70px}.rows div{display:grid;grid-template-columns:1fr 1.5fr auto;gap:40px;padding:44px 0;border-top:1px solid #d5dbe8;align-items:center}
  .rows h3{font:400 40px 'Constantia',serif}.rows p{font-size:22px;color:#4c5a74;line-height:1.5}.rows span{font-size:21px;font-weight:600;color:#2f6df6}
  .cta{margin-top:70px;background:#2f6df6;color:#fff;padding:100px 70px;text-align:center}.cta h3{font:400 66px 'Constantia',serif}.cta .b{margin-top:40px;background:#fff;color:#0f1e38;border-radius:6px}`,
  `<nav><b>Calder &amp; Finch</b><ul><li>Tax</li><li>Bookkeeping</li><li>Advisory</li><li>About</li></ul><span class="b">Book a consultation</span></nav>
  <header><div><h1>Clear answers. Fewer surprises.</h1><p>Tax planning and bookkeeping for people who would rather be running their business.</p><div class="row"><span class="b">Request a time</span><span class="b">Our services</span></div></div><div class="art"><i class="c"></i><i class="d"></i><i class="e"></i><i class="f"></i></div></header>
  <h2>How we help</h2><div class="rows">${[['Tax planning', 'Plan ahead instead of scrambling in April, personally and for the business.', 'Read more'], ['Bookkeeping', 'Monthly books that are tidy and on time, so you always know where you stand.', 'Read more'], ['Consultations', 'Thirty minutes to talk through your situation, in person or by video.', 'Pick a time']].map(([a, b, c]) => `<div><h3>${a}</h3><p>${b}</p><span>${c}</span></div>`).join('')}</div>
  <div class="cta"><h3>Start with a thirty minute talk.</h3><span class="b">Request a consultation</span></div>`)

const hills = `<svg viewBox="0 0 1520 560" preserveAspectRatio="none" style="position:absolute;left:0;bottom:0;width:1520px;height:560px"><path d="M0 300C260 170 470 210 700 270S1180 340 1520 160V560H0Z" fill="#2f7d4a"/><path d="M0 400C300 290 560 340 820 390S1300 380 1520 300V560H0Z" fill="#1f5c38"/><path d="M0 490C340 420 640 460 920 490S1360 470 1520 430V560H0Z" fill="#123a24"/>${[[150, 330], [235, 352], [1210, 250], [1300, 228], [1385, 262], [610, 292]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-5" y="20" width="10" height="46" fill="#0e2b1a"/><ellipse cy="0" rx="34" ry="52" fill="#174a2c"/><ellipse cx="-9" cy="-10" rx="20" ry="34" fill="#276b40"/></g>`).join('')}</svg>`

const garden = base(`body{background:#f2f5ec;color:#142a1c;font-family:'Segoe UI','DM Sans'}
  header{position:relative;height:923px;background:linear-gradient(#f9e7c2,#cfe6c8 55%,#8fc193)}nav{position:relative;z-index:2}nav b{font-size:34px;font-weight:700}nav .b{background:#142a1c;color:#fff;border-radius:40px;padding:14px 28px;font-size:19px}
  .sun{position:absolute;width:250px;height:250px;border-radius:50%;right:240px;top:190px;background:radial-gradient(circle,#fff7da,#ffd36e 70%)}
  h1{position:relative;font-size:112px;font-weight:700;line-height:1;letter-spacing:-.025em;padding:76px 70px 0;max-width:900px}header p{position:relative;font-size:27px;padding:28px 70px;max-width:640px;line-height:1.55}
  header .b.go{position:relative;margin-left:70px;background:#142a1c;color:#fff;border-radius:50px;z-index:2}
  h2{font-size:60px;font-weight:700;padding:90px 70px 40px}
  .plans{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;padding:0 70px}.plans div{border-radius:34px;padding:46px;background:#fff;min-height:430px;position:relative;overflow:hidden}
  .plans div::after{content:'';position:absolute;right:-70px;bottom:-90px;width:290px;height:290px;border-radius:50% 0 50% 50%;background:var(--c);opacity:.85}
  .plans h3{font-size:38px}.plans p{font-size:22px;line-height:1.6;margin-top:14px;color:#44604f;max-width:300px}
  .cta{margin:80px 70px 0;padding:80px;border-radius:40px;background:#1f5c38;color:#fff;display:flex;justify-content:space-between;align-items:center}.cta h3{font-size:56px;max-width:760px;line-height:1.1}.cta .b{background:#ffd36e;color:#142a1c;border-radius:50px}`,
  `<header><div class="sun"></div>${hills}<nav><b>Greenway</b><ul><li>Lawn care</li><li>Design</li><li>Cleanups</li><li>Our work</li></ul><span class="b">Free estimate</span></nav>
  <h1>Yards you want to be in.</h1><p>Request a free estimate and choose your visit time online.</p><span class="b go">Book a visit</span></header>
  <h2>Pick what your yard needs</h2><div class="plans">${[['Lawn care', 'Weekly or seasonal mowing, edging and feeding.', '#8fd07f'], ['Design and install', 'Beds, patios and planting, planned with you.', '#ffd36e'], ['Cleanups', 'Spring and fall resets, with everything hauled away.', '#ff9f6e']].map(([a, b, c]) => `<div style="--c:${c}"><h3>${a}</h3><p>${b}</p></div>`).join('')}</div>
  <div class="cta"><h3>Tell us about the yard. We reply with a time.</h3><span class="b">Request an estimate</span></div><div style="height:80px"></div>`)

async function phones() {
  const a = await photo('concierge', [0.25, 0.05, 0.5, 0.9], 500)
  const phone = (css, inner) => `<div class="p" style="${css}">${inner}</div>`
  const hotelPhone = `<div class="top" style="background:url(${a}) center/cover;color:#fff"><b style="font:400 24px Constantia">Maison Aurel</b><h3 style="font:400 44px/1.05 Constantia">Stay somewhere worth remembering.</h3></div><div class="body" style="background:#f3ede3;color:#241d17"><span style="background:#9c6b3f;color:#fff">Check availability</span><em>The Lounge Suite</em><em>Gallery Room</em><em>Atrium Room</em></div>`
  const carPhone = `<div class="top" style="background:radial-gradient(ellipse 90% 40% at 60% 85%,rgba(255,110,40,.45),transparent),#10131b;color:#fff"><b style="font:700 24px Bahnschrift">NORTHLINE</b><h3 style="font:700 56px/.98 Bahnschrift">Pick up<br><i style="color:#ff7a36;font-style:normal">something great.</i></h3>${car.replace('width="900"', 'style="width:100%;height:110px"')}</div><div class="body" style="background:#0c0e13;color:#fff"><span style="background:#ff7a36;color:#160a02">Find cars</span><em>Coupe</em><em>Tourer</em><em>City</em></div>`
  const gardenPhone = `<div class="top" style="background:linear-gradient(#f9e7c2,#8fc193 70%,#1f5c38);color:#142a1c"><b style="font-size:24px">Greenway</b><h3 style="font:700 50px/1.02 'Segoe UI'">Yards you want to be in.</h3></div><div class="body" style="background:#f2f5ec;color:#142a1c"><span style="background:#142a1c;color:#fff">Book a visit</span><em>Lawn care</em><em>Design and install</em><em>Cleanups</em></div>`
  const row = (y) => `<div class="row" style="top:${y}px">${phone('transform:translateY(60px) rotate(-5deg)', hotelPhone)}${phone('z-index:2', carPhone)}${phone('transform:translateY(60px) rotate(5deg)', gardenPhone)}</div>`
  return base(`body{height:2300px;background:radial-gradient(ellipse 70% 30% at 50% 18%,#3b4bb8,transparent),radial-gradient(ellipse 70% 30% at 40% 70%,#6b3fb8,transparent),#0b0f24;font-family:'DM Sans';color:#fff}
  h2{font:700 80px 'Syne';text-align:center;padding-top:56px}
  .row{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:50px}
  .p{width:390px;height:780px;border-radius:56px;border:12px solid #05070e;overflow:hidden;box-shadow:0 50px 90px rgba(0,0,0,.55);display:flex;flex-direction:column;background:#000}
  .top{flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:34px 28px}.body{padding:24px 28px 34px;display:grid;gap:12px}
  .body span{display:block;text-align:center;padding:18px;border-radius:12px;font-weight:700;font-size:20px}.body em{font-style:normal;font-size:19px;padding:13px 0;border-bottom:1px solid rgba(128,128,128,.3)}
  .two{position:absolute;left:0;right:0;top:1260px;text-align:center;font:700 66px 'Syne'}`,
  `<h2>Designed for the phone first</h2>${row(210)}<div class="two">Quick to read. Easy to tap.</div>${row(1420)}`)
}

/** A concept site as it reads on a phone, for the two upright screens. */
const handset = (css, body) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:'DM Sans';src:url(${font('dmsans-latin.woff2')});font-weight:300 700}
*{margin:0;padding:0;box-sizing:border-box}body{width:620px;overflow:hidden;-webkit-font-smoothing:antialiased}
nav{display:flex;justify-content:space-between;align-items:center;padding:34px 40px;font-size:30px}nav i{width:44px;height:3px;background:currentColor;box-shadow:0 -12px currentColor,0 12px currentColor}
.go{display:block;margin:0 40px;padding:28px;text-align:center;font-size:28px;font-weight:700;border-radius:14px}
.card{margin:30px 40px 0}.card img{width:100%;height:330px;object-fit:cover;border-radius:18px;display:block}.card h3{font-size:36px;margin-top:20px}.card p{font-size:24px;line-height:1.5;margin-top:8px;opacity:.75}
${css}</style>${body}`

async function spa() {
  const a = await photo('lounge', [0.1, 0.15, 0.55, 0.8], 560, { saturation: 0.75, brightness: 1.15 })
  const b = await photo('concierge', [0.05, 0.1, 0.5, 0.85], 560, { saturation: 0.8, brightness: 1.1 })
  return handset(`body{background:#efe9df;color:#2b2620;font-family:'Constantia',serif}header{height:900px;display:flex;flex-direction:column;justify-content:space-between;color:#fff;background:linear-gradient(rgba(20,16,12,.25),rgba(20,16,12,.75)),url(${a}) center/cover;padding-bottom:44px}h1{font-size:74px;font-weight:400;line-height:1.04;padding:0 40px 30px}.go{background:#efe9df;color:#2b2620;font-family:'DM Sans'}h2{font-size:48px;font-weight:400;padding:60px 40px 0}`,
  `<header><nav><b>Sorrel &amp; Stone</b><i></i></nav><div><h1>An hour that feels like a day off.</h1><span class="go">Choose a time</span></div></header><h2>Treatments</h2><div class="card"><img src="${b}"><h3>Warm stone massage</h3><p>Sixty or ninety minutes. Pick a time online.</p></div><div class="card"><img src="${a}"><h3>Quiet facial</h3><p>Calm, unhurried and tailored to your skin.</p></div><div style="height:70px"></div><span class="go" style="background:#2b2620;color:#efe9df;font-family:'DM Sans'">Book a visit</span><div style="height:60px"></div>`)
}

const barber = handset(`body{background:#101214;color:#f1ede4;font-family:'Bahnschrift','DM Sans'}header{height:880px;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(ellipse 90% 45% at 70% 30%,rgba(222,168,84,.38),transparent),#101214;padding-bottom:44px}h1{font-size:104px;line-height:.94;padding:0 40px 30px}h1 em{display:block;font-style:normal;color:#dea854}.go{background:#dea854;color:#17120a}.list{margin:50px 40px 0}.list div{display:flex;justify-content:space-between;padding:34px 0;border-top:1px solid #34383d;font-size:34px}.list b{color:#dea854}h2{font-size:50px;padding:20px 40px 0}.times{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin:30px 40px}.times span{border:2px solid #4a4f55;border-radius:12px;padding:24px 0;text-align:center;font-size:28px}.times span:nth-child(2){background:#dea854;border-color:#dea854;color:#17120a}`,
  `<header><nav><b>FIELD DAY BARBERS</b><i></i></nav><div><h1>Sharp by<em>Saturday.</em></h1><span class="go">Book a chair</span></div></header><div class="list">${[['Haircut', '$32'], ['Cut and beard', '$46'], ['Beard tidy', '$20'], ['Kids', '$24']].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div><h2>Today</h2><div class="times">${['10:30', '11:15', '1:00', '2:45', '3:30', '5:00'].map((x) => `<span>${x}</span>`).join('')}</div><span class="go">Hold my time</span><div style="height:60px"></div>`)

const pages = { m1: [await spa(), 2250, 620, 620], m2: [barber, 2150, 620, 620], main: [await hotel(), 2300, 1280], n1: [rental, 1990, 1040], n2: [firm, 2200, 1040], s1: [garden, 2040, 1040], s2: [await phones(), 2300, 1040] }
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1520, height: 920 } })
for (const [name, [html, height, width, across = 1520]] of Object.entries(pages)) {
  await page.setViewportSize({ width: across, height })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const full = await page.screenshot({ clip: { x: 0, y: 0, width: across, height } })
  const info = await sharp(full).resize(width).webp({ quality: 82 }).toFile(`${OUT}/${name}.webp`)
  console.log(name, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`)
  if (process.argv[2] === 'png') writeFileSync(`blender/atrium/renders/screen-${name}.png`, full)
}
await browser.close()
