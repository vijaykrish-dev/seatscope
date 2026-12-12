// Frame timing + screencast of the key transitions on the real GPU.
// node trace.mjs <outdir>
import puppeteer from 'puppeteer-core'
import fs from 'fs'
const OUT = process.argv[2] || 'trace'; fs.mkdirSync(OUT, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 920 })
const logs = []; page.on('console', (m) => ['error', 'warning'].includes(m.type()) && logs.push(m.text())); page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
await page.evaluateOnNewDocument(() => { window.__ft = []; const loop = (t) => { window.__ft.push(t); requestAnimationFrame(loop) }; requestAnimationFrame(loop) })
const cdp = await page.createCDPSession()
let frames = [], rec = null
cdp.on('Page.screencastFrame', async (f) => { if (rec) frames.push({ t: f.metadata.timestamp, d: f.data }); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 700, maxHeight: 460, everyNthFrame: 1 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const stats = []
async function seg(label, fn, ms, keepFrames = 0) {
  const t0 = await page.evaluate(() => performance.now()); frames = []; rec = label
  await fn(); await sleep(ms)
  rec = null
  const ft = await page.evaluate((t0) => window.__ft.filter((t) => t >= t0), t0)
  const d = ft.slice(1).map((t, i) => t - ft[i]).sort((a, b) => a - b)
  const p = (q) => d[Math.min(d.length - 1, Math.floor(q * d.length))]?.toFixed(1)
  stats.push({ label, frames: d.length, fps: (d.length / (ms / 1000)).toFixed(0), p50: p(0.5), p95: p(0.95), max: d.at(-1)?.toFixed(0), long50: d.filter((x) => x > 50).length })
  if (keepFrames) { const step = Math.max(1, Math.floor(frames.length / keepFrames)); frames.filter((_, i) => i % step === 0).slice(0, keepFrames).forEach((f, i) => fs.writeFileSync(`${OUT}/${label}-${String(i).padStart(2, '0')}.jpg`, Buffer.from(f.d, 'base64'))) }
}
await page.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await page.evaluate(() => sessionStorage.clear())
await seg('load', () => page.reload({ waitUntil: 'networkidle0' }), 3000)
const scrollTo = (y) => page.evaluate((y) => window.scrollTo(0, y), y)
const sec = (id, f = 0) => page.evaluate((id, f) => { const e = document.getElementById(id); return e.offsetTop + e.offsetHeight * f }, id, f)
await seg('scroll-hero', async () => { for (let y = 0; y <= 700; y += 35) { await scrollTo(y); await sleep(16) } }, 1200)
const r0 = await sec('reveal', 0), r1 = await sec('reveal', 0.75)
await seg('reveal-forward', async () => { for (let i = 0; i <= 40; i++) { await scrollTo(r0 + (r1 - r0) * i / 40); await sleep(25) } }, 1500, 14)
await seg('reveal-reverse', async () => { for (let i = 40; i >= 0; i--) { await scrollTo(r0 + (r1 - r0) * i / 40); await sleep(25) } }, 1500, 14)
await seg('to-try', async () => { await scrollTo(await sec('try')) }, 2500, 8)
await seg('select-seats', async () => { for (const id of ['3C', '12A', '20E', '27F', '9B', '15D']) { await page.evaluate((id) => window.__seatscope.select(id), id); await sleep(120) } }, 800, 10)
await seg('seat-entry', () => page.evaluate(() => window.__seatscope.preview('15D')), 3500, 16)
await seg('seat-switch', async () => { for (const id of ['15F', '3A', '26C']) { await page.evaluate((id) => window.__seatscope.preview(id), id); await sleep(300) } }, 3000, 12)
await seg('seat-return', () => page.evaluate(() => window.__seatscope.back()), 3000, 14)
await seg('to-search-up', async () => { await scrollTo(0) }, 2500, 6)
console.table(stats)
console.log('console:', logs.filter((l) => !/Clock|PCF/.test(l)).slice(0, 10))
await b.close()
