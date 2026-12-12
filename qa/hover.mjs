// Sweep the mouse over the cabin in the homepage demo; detect flashes (big frame-to-frame
// brightness jumps), shader recompiles and renderer reconfiguration.
import puppeteer from 'puppeteer-core'
import { PNG } from 'pngjs'
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage(); await p.setViewport({ width: 1400, height: 920 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await p.goto('http://localhost:5860/', { waitUntil: 'networkidle0' }); await sleep(2500)
await p.evaluate(() => window.scrollTo(0, document.getElementById('try').offsetTop)); await sleep(3500)
const before = await p.evaluate(() => ({ programs: window.__ssGL.info.programs.length, shadowType: window.__ssGL.shadowMap.type }))
await p.evaluate(() => { window.__tips = 0; window.__cursor = 0; new MutationObserver((m) => { for (const r of m) for (const n of [...r.addedNodes, ...r.removedNodes]) if (n.classList?.contains('hover-tip')) window.__tips++ }).observe(document.body, { childList: true, subtree: true }); let last = ''; setInterval(() => {}, 1000); const d = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'cursor'); const desc = document.body.style; const orig = desc.setProperty.bind(desc); Object.defineProperty(desc, 'cursor', { set(v) { if (v !== last) { window.__cursor++; last = v } orig('cursor', v) }, get() { return last } }) }); await p.evaluate(() => { const gl = window.__ssGL; window.__cfg = 0; const orig = gl.setPixelRatio.bind(gl); gl.setPixelRatio = (r) => { window.__cfg++; return orig(r) } })
const cdp = await p.createCDPSession(); const lum = []
cdp.on('Page.screencastFrame', async (f) => { const png = PNG.sync.read(Buffer.from(f.data, 'base64')); let s = 0, n = 0; for (let i = 0; i < png.data.length; i += 4 * 53) { s += png.data[i] + png.data[i + 1] + png.data[i + 2]; n++ } lum.push(s / n / 3); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 560, maxHeight: 368 })
for (let x = 120; x < 960; x += 14) { await p.mouse.move(x, 455 + Math.sin(x / 40) * 60); await sleep(16) }
await sleep(500); await cdp.send('Page.stopScreencast')
const after = await p.evaluate(() => ({ programs: window.__ssGL.info.programs.length, setPixelRatioCalls: window.__cfg, tooltipAddRemove: window.__tips, cursorChanges: window.__cursor }))
const jumps = lum.slice(1).map((v, i) => Math.abs(v - lum[i])).sort((a, c) => c - a)
console.log(JSON.stringify({ before, after, frames: lum.length, biggestLumaJumps: jumps.slice(0, 5).map((v) => v.toFixed(1)), medianJump: jumps[Math.floor(jumps.length / 2)]?.toFixed(2) }))
await b.close()
