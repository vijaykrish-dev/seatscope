// Interior look + compare panel: seat views in each cabin and the compare table at two widths.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const booking = JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1, cabin: 'economy' }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const errs = []; p.on('pageerror', (e) => errs.push(e.message))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' })
await p.evaluate((bk) => { sessionStorage.setItem('seatscope-booking-v1', bk); history.replaceState(null, '', '/#/seats') }, booking)
await p.reload({ waitUntil: 'networkidle0' }); await sleep(4000)
for (const [id, yaw, pitch] of [['5F', 0.25, 0], ['20C', -0.5, 0.05], ['14F', 0.6, 0.05], ['24D', 0.55, 0.12], ['2A', 0.3, 0], ['13A', 0, 0]]) {
  await p.evaluate((id) => window.__seatscope.preview(id), id); await sleep(4200)
  await p.evaluate((y, pi) => Object.assign(window.__seatscope && window.__ssCamera && {}, {}), yaw, pitch)
  await p.evaluate((y, pi) => { const l = document.querySelector('.look-layer'); l?.focus(); }, yaw, pitch)
  await p.evaluate((y, pi) => window.__seatscope.look(y, pi), yaw, pitch)
  await p.evaluate(() => { /* keep ready flag */ })
  await sleep(1400)
  await p.screenshot({ path: `${OUT}/v-${id}.png` })
  await p.evaluate(() => window.__seatscope.back()); await sleep(2500)
}
await p.evaluate(() => window.__seatscope.compare('1F', '25C')); await sleep(800)
await p.screenshot({ path: `${OUT}/cmp-1400.png` })
await p.setViewport({ width: 1180, height: 820 }); await sleep(1200)
await p.screenshot({ path: `${OUT}/cmp-1180.png` })
const over = await p.evaluate(() => { const sp = document.querySelector('.sp'); return [...sp.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > sp.getBoundingClientRect().right + 1).map((e) => e.className).slice(0, 5) })
console.log('overflowing in panel:', JSON.stringify(over), 'errors', errs)
await b.close()
