// Three-cabin check: for one seat per class — search in that class, pick a flight
// and fare, select the seat on the 2D map, switch to 3D, preview it, turn round
// 180°, return, confirm, fill the traveler and read the review price lines.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'classes'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/context lost/i.test(m.text()) && errs.push(m.text()))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clickText = (sel, t) => p.evaluate((sel, t) => { const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.includes(t)); el?.click(); return !!el }, sel, t)
const txt = () => p.evaluate(() => document.body.innerText)
for (const [cabin, id, searched] of [['first', '1A', 'first'], ['business', '4C', 'business'], ['economy', '20E', 'economy'], ['business', '6F', 'economy']]) {
  await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(1200)
  await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'networkidle0' }); await sleep(1500)
  await p.select('#pax', searched); await sleep(200)
  await clickText('button', 'Search flights'); await sleep(900)
  const resultsHead = await p.evaluate(() => document.querySelector('.results-head p')?.textContent)
  await clickText('button', 'Select'); await sleep(300)
  if (!(await p.evaluate(() => location.hash.includes('fare')))) await p.evaluate(() => document.querySelector('.flight button, .results button.btn-primary')?.click())
  await sleep(700)
  await clickText('button', 'Continue with Value'); await sleep(4500)
  // 2D map selection
  await clickText('.seg button', '2D map'); await sleep(600)
  await p.click(`.seat2d[aria-label^="Seat ${id},"]`); await sleep(400)
  const hop = await p.evaluate(() => [...document.querySelectorAll('.hop-seat')].map((x) => x.textContent).join(''))
  await p.screenshot({ path: `${OUT}/${id}-map2d.png` })
  // back to 3D: selection kept
  await clickText('.seg button', '3D cabin'); await sleep(1500)
  const sel3d = await p.evaluate(() => window.__seatscope.state().selectedId)
  await clickText('button', 'View from seat'); await sleep(5000)
  await p.screenshot({ path: `${OUT}/${id}-seat.png`, clip: { x: 0, y: 120, width: 1020, height: 800 } })
  const eye0 = await p.evaluate(() => window.__ssCamera.position.toArray().map((v) => +v.toFixed(2)))
  for (let k = 0; k < 16; k++) await p.keyboard.press('ArrowLeft')
  await sleep(1200)
  await p.screenshot({ path: `${OUT}/${id}-behind.png`, clip: { x: 0, y: 120, width: 1020, height: 800 } })
  const eye1 = await p.evaluate(() => window.__ssCamera.position.toArray().map((v) => +v.toFixed(2)))
  const expected = await p.evaluate((id) => window.__seatscope.expectedEye(id).map((v) => +v.toFixed(2)), id)
  await clickText('.stage-toolbar button', 'Back to seat map'); await sleep(2500)
  const panel = await p.evaluate(() => document.querySelector('.sp')?.innerText.replace(/\n+/g, ' | '))
  await clickText('button', 'Confirm seat'); await sleep(800)
  await clickText('button', 'Fill sample traveler'); await sleep(300)
  await clickText('button', 'Continue'); await sleep(900)
  const review = await p.evaluate(() => [...document.querySelectorAll('.price-summary .ps-row')].map((r) => r.innerText.replace(/\n/g, ' ')).join(' / '))
  const reviewFacts = await p.evaluate(() => document.querySelector('.facts-grid')?.innerText.replace(/\n/g, ' '))
  await p.screenshot({ path: `${OUT}/${id}-review.png` })
  console.log(`\n== ${id} (${cabin}, searched ${searched})`, '\nresults:', resultsHead, '\nrow shortcuts:', hop, '| 3D keeps selection:', sel3d === id,
    '\neye', JSON.stringify(eye0), 'after 180°', JSON.stringify(eye1), 'expected', JSON.stringify(expected), '\npanel:', panel?.slice(0, 260), '\nreview route', await p.evaluate(() => location.hash), '\nprice:', review, '\nfacts:', reviewFacts)
}
console.log('\nerrors:', errs.slice(0, 5))
await b.close()
