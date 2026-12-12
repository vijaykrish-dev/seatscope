// Recording frames: seat entry into 14A, then a full 360° turn with the arrow keys, reset and back.
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'turn'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' })
await p.evaluate(() => { sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })); history.replaceState(null, '', '/#/seats') })
await p.reload({ waitUntil: 'networkidle0' }); await sleep(4000)
await p.evaluate(() => window.__seatscope.select('14A')); await sleep(800)
let n = 0
const shot = () => p.screenshot({ path: `${OUT}/f${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 80 })
for (let i = 0; i < 6; i++) await shot()
await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.includes('View from seat'))?.click())
for (let i = 0; i < 45; i++) await shot()
const eye = await p.evaluate(() => window.__ssCamera.position.toArray().map((v) => +v.toFixed(3)))
const focused = await p.evaluate(() => document.activeElement?.className)
for (let k = 0; k < 32; k++) { await p.keyboard.press('ArrowLeft'); await shot(); await shot() } // 32 × 0.2 rad ≈ 367°
const eye2 = await p.evaluate(() => window.__ssCamera.position.toArray().map((v) => +v.toFixed(3)))
for (let k = 0; k < 8; k++) { await p.keyboard.press('ArrowUp'); await shot() }
for (let i = 0; i < 6; i++) await shot()
await p.evaluate(() => [...document.querySelectorAll('.stage-toolbar button')].find((x) => x.textContent.includes('Reset'))?.click())
for (let i = 0; i < 10; i++) await shot()
await p.evaluate(() => [...document.querySelectorAll('.stage-toolbar button')].find((x) => x.textContent.includes('Back to seat map'))?.click())
for (let i = 0; i < 40; i++) await shot()
console.log(JSON.stringify({ eye, eye2, focused, after: await p.evaluate(() => ({ ...window.__seatscope.state(), focus: document.activeElement?.textContent?.trim() })) }))
await b.close()
