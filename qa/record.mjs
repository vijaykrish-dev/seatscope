// Records the real browser (GPU) via CDP screencast and writes a GIF.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
import fs from 'fs'
import gifenc from 'gifenc'
const { GIFEncoder, quantize, applyPalette } = gifenc
const OUT = process.argv[2] || 'clip.gif'
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const cdp = await p.createCDPSession()
const frames = []; let on = false
cdp.on('Page.screencastFrame', async (f) => { if (on) frames.push({ t: f.metadata.timestamp, d: f.data }); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await p.evaluate(() => sessionStorage.clear()); await p.reload({ waitUntil: 'networkidle0' }); await sleep(3000)
await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 700, maxHeight: 460, everyNthFrame: 1 })
on = true
const sec = (id, f = 0) => p.evaluate((id, f) => { const e = document.getElementById(id); return e.offsetTop + e.offsetHeight * f }, id, f)
const scroll = async (a, bb, n, ms) => { for (let i = 0; i <= n; i++) { await p.evaluate((y) => window.scrollTo(0, y), a + (bb - a) * i / n); await sleep(ms) } }
await sleep(800)
await scroll(0, await sec('reveal', 0.75), 70, 40)            // forward: orbit + reveal fade
await sleep(700)
await scroll(await sec('reveal', 0.75), await sec('reveal', 0.1), 40, 40) // reverse
await sleep(500)
await p.evaluate(async () => window.scrollTo(0, document.getElementById('try').offsetTop)); await sleep(2200)
for (const id of ['3C', '12A', '20E', '27F', '9B', '15D', '22A']) { await p.evaluate((id) => window.__seatscope.select(id), id); await sleep(320) }
await p.evaluate(() => window.__seatscope.preview('22A')); await sleep(4200)
await p.evaluate(() => window.__seatscope.look(-0.5, -0.05)); await sleep(1200)
await p.evaluate(() => window.__seatscope.back()); await sleep(3600)
on = false; await cdp.send('Page.stopScreencast'); await b.close()
// resample to 12 fps
const t0 = frames[0].t, t1 = frames.at(-1).t, fps = 12, picks = []
for (let t = t0, i = 0; t <= t1; t += 1 / fps) { while (i < frames.length - 1 && frames[i + 1].t <= t) i++; picks.push(frames[i]) }
const gif = GIFEncoder()
for (const f of picks) {
  const png = PNG.sync.read(Buffer.from(f.d, 'base64'))
  const pal = quantize(png.data, 256); const idx = applyPalette(png.data, pal)
  gif.writeFrame(idx, png.width, png.height, { palette: pal, delay: 1000 / fps })
}
gif.finish(); fs.writeFileSync(OUT, gif.bytes())
console.log('frames', frames.length, 'gif frames', picks.length, 'seconds', (t1 - t0).toFixed(1), 'bytes', gif.bytes().length)
