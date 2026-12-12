// React Bits Tear Ticket on the boarding pass: drag the stub in an arc so the
// fibres stretch and snap, release so it drops; then the keyboard path.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'tear'; fs.mkdirSync(OUT, { recursive: true })
const W = Number(process.env.W || 1400), H = Number(process.env.H || 920)
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: W, height: H })
const errs = []; p.on('pageerror', (e) => errs.push(e.message))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(1200)
await p.evaluate(() => { sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1, cabin: 'economy' }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value', seatId: '4A', traveler: { title: 'Ms', first: 'Aarthi', last: 'Raman', email: 'aarthi.raman@example.com', phone: '98400 12345', dob: '1996-04-18' }, bags: 0, pnr: 'VLNJKW', paidAt: '2026-12-11T00:00:00Z' })); history.replaceState(null, '', '/#/ticket') })
await p.reload({ waitUntil: 'networkidle0' }); await sleep(1500)
await p.screenshot({ path: `${OUT}/1-ticket.png` })
const box = await p.evaluate(() => { const r = document.querySelector('.tear-ticket__stub').getBoundingClientRect(); const v = document.querySelector('.tear-ticket').dataset.orientation === 'vertical'; return { x: v ? r.left + r.width * 0.85 : r.left + r.width / 2, y: v ? r.top + r.height / 2 : r.top + r.height * 0.85, v: document.querySelector('.tear-ticket').dataset.orientation === 'vertical' } })
await p.mouse.move(box.x, box.y); await p.mouse.down()
for (let i = 1; i <= 14; i++) { await p.mouse.move(box.x + (box.v ? -i * 1 : i * 4), box.y + (box.v ? i * 6 : -i * 6)); await sleep(35) }
await p.screenshot({ path: `${OUT}/2-fibres.png` })
for (let i = 15; i <= 48; i++) { await p.mouse.move(box.x + (box.v ? -i * 1 : i * 4), box.y + (box.v ? i * 6 : -i * 6)); await sleep(25) }
await p.screenshot({ path: `${OUT}/3-free.png` })
await p.mouse.up(); await sleep(250)
await p.screenshot({ path: `${OUT}/4-dropping.png` })
await sleep(1200)
await p.screenshot({ path: `${OUT}/5-torn.png` })
console.log('torn:', await p.evaluate(() => [document.querySelector('.tear-ticket').hasAttribute('data-used'), document.querySelector('.pass-status').textContent.slice(0, 50)]))
await p.reload({ waitUntil: 'networkidle0' }); await sleep(900)
await p.focus('.tear-ticket__piece--stub'); await p.keyboard.press('Enter'); await sleep(900)
console.log('keyboard tear:', await p.evaluate(() => document.querySelector('.tear-ticket').hasAttribute('data-used')))
console.log('errors:', errs.length ? errs : 'none')
await b.close()
