// Rapid inputs + resize during transitions: state, camera and shell must end coherent.
import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/CONTEXT LOST/.test(m.text()) && errs.push(m.text()))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(1200)
await p.evaluate(() => { sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })); history.replaceState(null, '', '/#/seats') })
await p.reload({ waitUntil: 'networkidle0' }); await sleep(3500)
const check = async (label, id) => {
  const r = await p.evaluate((id) => {
    const s = window.__seatscope.state(); const cam = window.__ssCamera.position.toArray()
    const eye = id ? window.__seatscope.expectedEye(id) : null
    let shell = null; window.__ssScene.traverse((o) => { if (o.name === 'upper-shell') shell = o.visible })
    return { s, d: eye ? Math.hypot(...cam.map((c, i) => c - eye[i])) : null, camY: cam[1], shellVisible: shell }
  }, id)
  console.log(label, JSON.stringify(r))
}
// fire previews faster than transitions can finish
for (const id of ['2A', '27F', '14C', '9E', '22B']) { await p.evaluate((id) => window.__seatscope.preview(id), id); await sleep(150) }
await p.setViewport({ width: 900, height: 700 }); await sleep(250)
await p.evaluate(() => window.__seatscope.back()); await sleep(200)
await p.evaluate(() => window.__seatscope.preview('17D')); await sleep(200)
await p.setViewport({ width: 1400, height: 920 })
await sleep(6000); await check('settled at 17D:', '17D')
for (let i = 0; i < 6; i++) { await p.evaluate(() => window.__seatscope.back()); await sleep(120); await p.evaluate(() => window.__seatscope.preview('5B')); await sleep(120) }
await p.evaluate(() => window.__seatscope.back()); await sleep(6000); await check('back to map:', null)
await p.screenshot({ path: 'rapid-end.png' })
console.log('errors:', errs.length ? errs : 'none')
await b.close()
