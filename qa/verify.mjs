// Checks every seat: unique id, valid preview, camera reaches the seat's eye.
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.setViewport({ width: 1400, height: 920 })
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
const errs = []
page.on('pageerror', (e) => errs.push(e.message))
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await page.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await new Promise((r) => setTimeout(r, 1500))
await page.evaluate(() => sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })))
await page.evaluate(() => history.replaceState(null, '', '/#/seats'))
await page.reload({ waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 2500))
const v = await page.evaluate(() => window.__seatscope.validate())
console.log('validate:', v.count, 'seats,', v.unique, 'unique ids, problems:', v.problems.length ? v.problems : 'none')
const ids = await page.evaluate(() => Array.from(document.querySelectorAll('.hop-seat')).length >= 0 && Object.keys(window.__seatscope) && null)
const all = await page.evaluate(() => { const out = []; for (let r = 1; r <= 28; r++) for (const L of 'ABCDEF') out.push(r + L); return out })
let bad = []
for (const id of all) {
  await page.evaluate((id) => window.__seatscope.preview(id), id)
  await new Promise((r) => setTimeout(r, 450))
  const measure = () => page.evaluate((id) => ({ cam: window.__seatscope.camera(), eye: window.__seatscope.expectedEye(id), st: window.__seatscope.state(), badge: document.querySelector('.preview-badge')?.textContent }), id)
  let res = await measure()
  if (Math.hypot(...res.cam.map((c, i) => c - res.eye[i])) > 0.01) { await new Promise((r) => setTimeout(r, 2000)); res = await measure() }
  const d = Math.hypot(...res.cam.map((c, i) => c - res.eye[i]))
  if (d > 0.01 || res.st.previewId !== id || res.st.camMode !== 'seat' || !res.badge?.includes('Illustrative preview') || !res.badge.includes(id)) bad.push({ id, d, st: res.st, badge: res.badge })
}
console.log('previewed', all.length, 'seats; failures:', bad.length, bad.length ? JSON.stringify(bad.slice(0, 5)) : 'none')
await page.evaluate(() => window.__seatscope.back())
await new Promise((r) => setTimeout(r, 300))
console.log('after back:', JSON.stringify(await page.evaluate(() => window.__seatscope.state())))
console.log('errors:', errs.length ? errs.slice(0, 5) : 'none')
await browser.close()
