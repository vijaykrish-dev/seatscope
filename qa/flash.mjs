// Seat entry: rapid frames during "View from seat" for window/middle/aisle seats,
// plus look-around (yaw 180°, up, down), reset and return. Frames go to OUT for
// a white-pixel scan (qa/whitescan.py).
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'flash'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(800)
await p.evaluate(() => { sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })); history.replaceState(null, '', '/#/seats') })
await p.reload({ waitUntil: 'networkidle0' }); await sleep(4500)
const shot = (name) => p.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 0, y: 130, width: 1000, height: 780 } })
for (const id of ['16A', '8B', '22C']) {
  await p.evaluate((id) => window.__seatscope.preview(id), id)
  for (let i = 0; i < 22; i++) { await shot(`${id}-in-${String(i).padStart(2, '0')}`); await sleep(60) }
  await sleep(1500)
  const ready = await p.evaluate(() => document.querySelector('.look-hint')?.textContent)
  console.log(id, 'hint:', ready)
  await p.keyboard.press('Escape').catch(() => {})
  // re-enter for look-around (Escape left the preview)
  await p.evaluate((id) => window.__seatscope.preview(id), id); await sleep(3500)
  const eye0 = await p.evaluate(() => window.__ssCamera.position.toArray().map((v) => +v.toFixed(3)))
  for (let k = 0; k < 16; k++) await p.keyboard.press('ArrowLeft') // 16 * 0.2 = 3.2 rad ≈ 180°
  await sleep(900); await shot(`${id}-look-behind`)
  for (let k = 0; k < 14; k++) await p.keyboard.press('ArrowUp')
  await sleep(700); await shot(`${id}-look-up`)
  for (let k = 0; k < 26; k++) await p.keyboard.press('ArrowDown')
  await sleep(700); await shot(`${id}-look-down`)
  const eye1 = await p.evaluate(() => window.__ssCamera.position.toArray().map((v) => +v.toFixed(3)))
  await p.evaluate(() => [...document.querySelectorAll('.stage-toolbar button')].find((b) => b.textContent.includes('Reset'))?.click())
  await sleep(900); await shot(`${id}-reset`)
  console.log(id, 'eye before/after look', JSON.stringify(eye0), JSON.stringify(eye1), 'expected', JSON.stringify(await p.evaluate((id) => window.__seatscope.expectedEye(id), id)))
  await p.evaluate(() => [...document.querySelectorAll('.stage-toolbar button')].find((b) => b.textContent.includes('Back to seat map'))?.click())
  for (let i = 0; i < 14; i++) { await shot(`${id}-out-${String(i).padStart(2, '0')}`); await sleep(80) }
  const st = await p.evaluate(() => ({ ...window.__seatscope.state(), focus: document.activeElement?.textContent?.trim().slice(0, 30) }))
  console.log(id, 'after back', JSON.stringify(st))
  await sleep(2500)
}
// quick repeated previews
for (const id of ['3A', '20E', '9D', '27F', '12C']) { await p.evaluate((id) => window.__seatscope.preview(id), id); await sleep(250) }
for (let i = 0; i < 20; i++) { await shot(`rapid-${String(i).padStart(2, '0')}`); await sleep(80) }
await sleep(2500); console.log('rapid final', JSON.stringify(await p.evaluate(() => [window.__seatscope.state(), window.__ssCamera.position.toArray().map((v) => +v.toFixed(2)), window.__seatscope.expectedEye('12C')])))
await b.close()
