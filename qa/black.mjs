// Stress the current build on the real GPU and flag any frame where the 3D canvas is (near) black.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'fs'
const OUT = process.argv[2] || 'black'; fs.mkdirSync(OUT, { recursive: true })
const W = Number(process.argv[3] || 1400), H = Number(process.argv[4] || 920)
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await b.newPage()
await page.setViewport({ width: W, height: H })
const logs = []
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
await page.evaluateOnNewDocument(() => {
  const orig = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (...a) {
    const ctx = orig.apply(this, a)
    if (!this.__watched && /webgl/.test(a[0])) {
      this.__watched = true
      this.addEventListener('webglcontextlost', () => console.error('WEBGL CONTEXT LOST'))
      this.addEventListener('webglcontextrestored', () => console.warn('WEBGL CONTEXT RESTORED'))
    }
    return ctx
  }
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let n = 0
const flagged = []
async function check(label) {
  const rect = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((c) => c.offsetParent !== null || getComputedStyle(c).position); if (!c) return null; const r = c.getBoundingClientRect(); return { x: Math.max(0, r.x), y: Math.max(0, r.y), w: Math.min(r.width, innerWidth), h: Math.min(r.height, innerHeight - Math.max(0, r.y)) } })
  if (!rect || rect.w < 10 || rect.h < 10) return
  const buf = await page.screenshot({ clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } })
  const png = PNG.sync.read(buf)
  let sum = 0, dark = 0, cnt = 0
  for (let i = 0; i < png.data.length; i += 4 * 37) { const l = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]; sum += l; if (l < 20) dark++; cnt++ }
  const mean = sum / cnt, darkFrac = dark / cnt
  const tag = `${String(++n).padStart(2, '0')}-${label}`
  if (darkFrac > 0.5 || mean < 30) { flagged.push({ tag, mean: mean.toFixed(1), darkFrac: darkFrac.toFixed(2) }); fs.writeFileSync(`${OUT}/${tag}.png`, buf) }
  return { mean, darkFrac }
}
const seed = () => page.evaluate(() => sessionStorage.setItem('seatscope-booking-v1', JSON.stringify({ search: { from: 'MAA', to: 'DEL', date: '2026-12-24', adults: 1 }, flight: { id: 'VL 211', from: 'MAA', to: 'DEL', date: '2026-12-24', dep: '08:45', arr: '11:35', nextDay: false, duration: 170, stops: 0, via: null, aircraft: 'Velora V-180', price: 6270, seatsLeft: 9, onTime: 91 }, fareId: 'value' })))
await page.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(1500)
for (let i = 0; i <= 10; i++) { await page.evaluate((y) => window.scrollTo(0, y), i * 160); await sleep(120); await check(`home-scroll-${i}`) }
for (let loop = 0; loop < 4; loop++) {
  await seed(); await page.evaluate(() => { location.hash = '/seats' }); await sleep(300)
  for (let t = 0; t < 8; t++) { await sleep(250); await check(`seats-open-${loop}-${t}`) }
  for (const id of ['1A', '14A', '14C', '22E', '28F', '11D']) {
    await page.evaluate((id) => window.__seatscope?.preview(id), id)
    for (let t = 0; t < 6; t++) { await sleep(200); await check(`preview-${loop}-${id}-${t}`) }
  }
  await page.evaluate(() => window.__seatscope?.back()); for (let t = 0; t < 6; t++) { await sleep(200); await check(`back-${loop}-${t}`) }
  await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((e) => e.textContent.includes('2D'))?.click()); await sleep(300)
  await page.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((e) => e.textContent.includes('3D'))?.click()); for (let t = 0; t < 4; t++) { await sleep(250); await check(`retoggle-${loop}-${t}`) }
  await page.evaluate(() => { location.hash = '/home' }); for (let t = 0; t < 4; t++) { await sleep(250); await check(`home-again-${loop}-${t}`) }
}
console.log('checked', n, 'frames; flagged dark:', flagged.length ? JSON.stringify(flagged, null, 0) : 'none')
console.log('console:', logs.filter((l) => !l.includes('THREE.Clock')).slice(0, 40).join('\n') || 'clean')
await b.close()
